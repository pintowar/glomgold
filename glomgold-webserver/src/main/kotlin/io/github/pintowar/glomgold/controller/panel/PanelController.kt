package io.github.pintowar.glomgold.controller.panel

import io.github.pintowar.glomgold.controller.currentUserId
import io.github.pintowar.glomgold.dto.ChangePassword
import io.github.pintowar.glomgold.dto.CsvColumnMapping
import io.github.pintowar.glomgold.dto.ImportPreviewResponse
import io.github.pintowar.glomgold.dto.ImportResult
import io.github.pintowar.glomgold.dto.ItemBody
import io.github.pintowar.glomgold.dto.PanelAnnualReport
import io.github.pintowar.glomgold.dto.PanelOverallReport
import io.github.pintowar.glomgold.dto.ProfileInfo
import io.github.pintowar.glomgold.dto.UpdateProfile
import io.github.pintowar.glomgold.model.ItemOrigin
import io.github.pintowar.glomgold.model.toPeriod
import io.github.pintowar.glomgold.model.toPeriodMonth
import io.github.pintowar.glomgold.repo.AccountRepository
import io.github.pintowar.glomgold.repo.CategoryRepository
import io.github.pintowar.glomgold.repo.ItemRepository
import io.github.pintowar.glomgold.repo.UserRepository
import io.github.pintowar.glomgold.service.ImportService
import io.github.pintowar.glomgold.service.PanelService
import io.micronaut.http.HttpResponse
import io.micronaut.http.HttpStatus
import io.micronaut.http.MediaType
import io.micronaut.http.annotation.Body
import io.micronaut.http.annotation.Consumes
import io.micronaut.http.annotation.Controller
import io.micronaut.http.annotation.Delete
import io.micronaut.http.annotation.Get
import io.micronaut.http.annotation.Patch
import io.micronaut.http.annotation.PathVariable
import io.micronaut.http.annotation.Post
import io.micronaut.http.annotation.QueryValue
import io.micronaut.http.exceptions.HttpStatusException
import io.micronaut.http.multipart.CompletedFileUpload
import io.micronaut.http.server.multipart.MultipartBody
import io.micronaut.security.utils.SecurityService
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.flow.toSet
import kotlinx.coroutines.reactive.asFlow
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZoneOffset
import java.util.Locale

@Controller("/api/panel")
class PanelController(
    private val userRepository: UserRepository,
    private val itemRepository: ItemRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val panelService: PanelService,
    private val importService: ImportService,
    private val securityService: SecurityService
) {
    @Get("/{?period,accountId}")
    suspend fun panel(
        @QueryValue period: YearMonth?,
        @QueryValue accountId: Long?
    ) = panelService.panelInfo(securityService.currentUserId(), period ?: YearMonth.now(), accountId)

    @Get("/yearly-report{?year,type,accountId,byCategory}")
    suspend fun report(
        @QueryValue year: Int?,
        @QueryValue type: String?,
        @QueryValue accountId: Long?,
        @QueryValue byCategory: Boolean?
    ): PanelAnnualReport {
        val currentYear = year ?: YearMonth.now().year
        val currentType = if (type in listOf("EXPENSE", "INCOME")) type else ""
        return panelService.annualReport(
            securityService.currentUserId(),
            currentYear,
            currentType ?: "",
            accountId,
            byCategory ?: false
        )
    }

    @Get("/overall-report{?accountId}")
    suspend fun overallReport(
        @QueryValue accountId: Long?
    ): PanelOverallReport = panelService.overallReport(securityService.currentUserId(), accountId)

    @Post("/profile/password")
    suspend fun profilePassword(
        @Body passwords: ChangePassword
    ): HttpResponse<Unit> =
        userRepository.findById(securityService.currentUserId()).let { user ->
            if (user?.checkPassword(passwords.actualPassword) == true) {
                userRepository.update(user.apply { applyPassword(passwords.newPassword) })
                HttpResponse.ok()
            } else {
                HttpResponse.notModified()
            }
        }

    @Get("/profile")
    suspend fun profile(): HttpResponse<ProfileInfo> =
        userRepository.findById(securityService.currentUserId())?.let { user ->
            HttpResponse.ok(ProfileInfo(user.name, user.email, user.locale, user.timezone))
        } ?: HttpResponse.notFound()

    @Patch("/profile")
    suspend fun updateProfile(
        @Body dto: UpdateProfile
    ): HttpResponse<Unit> =
        userRepository.findById(securityService.currentUserId())?.let { user ->
            val emailOwner = userRepository.findByEmail(dto.email)
            if (emailOwner != null && emailOwner.id != user.id) {
                HttpResponse.status(HttpStatus.CONFLICT)
            } else {
                user.name = dto.name
                user.email = dto.email
                user.locale = dto.locale
                user.timezone = dto.timezone
                userRepository.update(user)
                HttpResponse.ok()
            }
        } ?: HttpResponse.notFound()

    @Get("/locales")
    fun panelLocales(): List<Locale> = Locale.getAvailableLocales().sortedBy { it.toLanguageTag() }

    @Get("/timezones")
    fun panelTimezones(): List<String> = ZoneId.getAvailableZoneIds().sorted()

    @Get("/item-complete{?description}")
    suspend fun itemComplete(
        @QueryValue description: String?
    ): List<String> {
        val desc = if (description != null) "$description%" else ""
        return if (desc.isNotEmpty()) {
            itemRepository.findDistinctDescriptionByUserIdAndDescriptionIlike(securityService.currentUserId(), desc)
        } else {
            emptyList()
        }
    }

    @Post("/add-item")
    suspend fun addItem(
        @Body item: ItemBody
    ): HttpResponse<Unit> {
        val userId = securityService.currentUserId()
        val accountId = item.accountId ?: return HttpResponse.badRequest()
        if (accountRepository.findByIdAndUserId(accountId, userId) == null) {
            return HttpResponse.badRequest()
        }
        if (item.categoryId != null && categoryRepository.findByIdAndUserId(item.categoryId, userId) == null) {
            return HttpResponse.badRequest()
        }
        itemRepository.save(item.toItem(userId, accountId))
        return HttpResponse.ok()
    }

    @Patch("/edit-item/{id}")
    suspend fun editItem(
        @PathVariable id: Long,
        @Body item: ItemBody
    ): HttpResponse<Unit> =
        itemRepository.findByIdAndUserId(id, securityService.currentUserId())?.let { foundItem ->
            if (item.categoryId != null &&
                categoryRepository.findByIdAndUserId(item.categoryId, securityService.currentUserId()) == null
            ) {
                return HttpResponse.badRequest()
            }
            itemRepository.update(id, foundItem.version!!, item.description, item.value, item.itemType, item.categoryId)
            HttpResponse.ok()
        } ?: HttpResponse.notFound()

    @Delete("/remove-item/{id}")
    suspend fun removeItem(
        @PathVariable id: Long
    ): HttpResponse<Unit> =
        itemRepository.findByIdAndUserId(id, securityService.currentUserId())?.let { item ->
            itemRepository.delete(item)
            HttpResponse.ok()
        } ?: HttpResponse.notFound()

    @Delete("/remove-items/{period}{?ids}")
    suspend fun removeItems(
        @PathVariable period: YearMonth,
        @QueryValue ids: List<Long>?
    ): HttpResponse<Unit> {
        val items =
            itemRepository
                .findByIdInAndPeriodAndUserId(ids ?: emptyList(), period.toPeriod(), securityService.currentUserId())
                .toList()
        return if (items.isEmpty()) {
            HttpResponse.notFound()
        } else {
            itemRepository.deleteAll(items)
            HttpResponse.ok()
        }
    }

    @Post("/copy-items")
    suspend fun copyItems(
        @Body items: List<ItemBody>
    ): HttpResponse<Unit> {
        val userId = securityService.currentUserId()
        val resolved =
            items.map { body ->
                val accountId = body.accountId ?: return HttpResponse.badRequest()
                if (accountRepository.findByIdAndUserId(accountId, userId) == null) {
                    return HttpResponse.badRequest()
                }
                if (body.categoryId != null && categoryRepository.findByIdAndUserId(body.categoryId, userId) == null) {
                    return HttpResponse.badRequest()
                }
                body.toItem(userId, accountId)
            }
        val itemsToCopy =
            resolved
                .groupBy { it.period.toPeriodMonth() }
                .flatMap { (period, periodItems) ->
                    val nextPeriod = period.plusMonths(1)
                    val nextItemsDesc =
                        periodItems
                            .flatMap { item ->
                                itemRepository
                                    .findByUserIdAndAccountIdAndPeriod(userId, item.accountId, nextPeriod.toPeriod())
                                    .map { it.description }
                                    .toList()
                            }.toSet()
                    periodItems
                        .filter { it.description !in nextItemsDesc }
                        .map { it.copy(period = nextPeriod.toPeriod()) }
                }
        if (itemsToCopy.isNotEmpty()) itemRepository.saveAll(itemsToCopy).toList()
        return HttpResponse.ok()
    }

    @Consumes(MediaType.MULTIPART_FORM_DATA)
    @Post("/import-preview")
    suspend fun importPreview(
        @Body body: MultipartBody
    ): ImportPreviewResponse = buildPreview(readImportForm(body))

    @Consumes(MediaType.MULTIPART_FORM_DATA)
    @Post("/import-items")
    suspend fun importItems(
        @Body body: MultipartBody
    ): HttpResponse<ImportResult> {
        val form = readImportForm(body)
        val userId = securityService.currentUserId()
        val targetAccount = form.accountId ?: return HttpResponse.badRequest()
        if (accountRepository.findByIdAndUserId(targetAccount, userId) == null) {
            return HttpResponse.badRequest()
        }
        val preview = buildPreview(form)
        return HttpResponse.ok(importService.importParsed(userId, targetAccount, preview.rows, preview.origin))
    }

    private suspend fun readImportForm(body: MultipartBody): ImportForm {
        val fields = mutableMapOf<String, String>()
        var file: CompletedFileUpload? = null
        body.asFlow().collect { part ->
            if (part is CompletedFileUpload) {
                if (part.name == "file") file = part
            } else {
                fields[part.name] = part.getBytes().toString(Charsets.UTF_8)
            }
        }
        return ImportForm(
            file = file ?: throw HttpStatusException(HttpStatus.BAD_REQUEST, "Missing file part"),
            accountId = fields["accountId"]?.toLongOrNull(),
            options =
                ImportOptions(
                    separator = fields["separator"],
                    dateFormat = fields["dateFormat"],
                    hasHeader = fields["hasHeader"],
                    mapDescription = fields["mapDescription"],
                    mapValue = fields["mapValue"],
                    mapType = fields["mapType"],
                    mapDate = fields["mapDate"]
                )
        )
    }

    private suspend fun buildPreview(form: ImportForm): ImportPreviewResponse {
        val bytes = form.file.bytes
        val origin = importService.detectOrigin(form.file.filename, bytes)
        val userZone = currentUserZone()
        if (origin == ItemOrigin.OFX) return importService.previewOfx(bytes, userZone)

        val options = form.options
        val sep = (options.separator?.ifEmpty { "," } ?: ",").first()
        val fmt = options.dateFormat?.ifBlank { "yyyy-MM-dd" } ?: "yyyy-MM-dd"
        val withHeader = options.hasHeader?.toBooleanStrictOrNull() ?: true
        val mapping =
            CsvColumnMapping(
                options.mapDescription?.ifBlank { null },
                options.mapValue?.ifBlank { null },
                options.mapType?.ifBlank { null },
                options.mapDate?.ifBlank { null }
            )
        if (mapping != CsvColumnMapping()) {
            return importService.previewCsv(bytes, sep, fmt, withHeader, mapping, userZone)
        }
        val first = importService.previewCsv(bytes, sep, fmt, withHeader, mapping, userZone)
        val defaults = importService.defaultMapping(first.headers)
        return importService.previewCsv(bytes, sep, fmt, withHeader, defaults, userZone)
    }

    private suspend fun currentUserZone(): ZoneId =
        userRepository.findById(securityService.currentUserId())?.timezone ?: ZoneOffset.UTC

    private data class ImportForm(
        val file: CompletedFileUpload,
        val accountId: Long? = null,
        val options: ImportOptions = ImportOptions()
    )

    private data class ImportOptions(
        val separator: String? = null,
        val dateFormat: String? = null,
        val hasHeader: String? = null,
        val mapDescription: String? = null,
        val mapValue: String? = null,
        val mapType: String? = null,
        val mapDate: String? = null
    )
}