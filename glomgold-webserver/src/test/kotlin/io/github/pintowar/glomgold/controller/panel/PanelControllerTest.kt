package io.github.pintowar.glomgold.controller.panel

import io.github.pintowar.glomgold.controller.AuthClient
import io.github.pintowar.glomgold.dto.BalancePercent
import io.github.pintowar.glomgold.dto.BalanceSummary
import io.github.pintowar.glomgold.dto.CategoryCommand
import io.github.pintowar.glomgold.dto.CategoryGroupCommand
import io.github.pintowar.glomgold.dto.ItemBody
import io.github.pintowar.glomgold.dto.PanelAnnualReport
import io.github.pintowar.glomgold.dto.PanelInfo
import io.github.pintowar.glomgold.dto.ProfileInfo
import io.github.pintowar.glomgold.dto.UpdateProfile
import io.github.pintowar.glomgold.model.Account
import io.github.pintowar.glomgold.model.AccountType
import io.github.pintowar.glomgold.model.Category
import io.github.pintowar.glomgold.model.CategoryGroup
import io.github.pintowar.glomgold.model.Item
import io.github.pintowar.glomgold.model.ItemType
import io.github.pintowar.glomgold.model.User
import io.github.pintowar.glomgold.model.toPeriod
import io.github.pintowar.glomgold.model.toPeriodMonth
import io.github.pintowar.glomgold.repo.AccountRepository
import io.github.pintowar.glomgold.repo.CategoryGroupRepository
import io.github.pintowar.glomgold.repo.CategoryRepository
import io.github.pintowar.glomgold.repo.ItemRepository
import io.github.pintowar.glomgold.repo.UserRepository
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.shouldBe
import io.kotest.provided.authCookie
import io.kotest.provided.fakeItems
import io.kotest.provided.fakeUsers
import io.micronaut.http.HttpHeaders
import io.micronaut.http.HttpResponse
import io.micronaut.http.HttpStatus
import io.micronaut.http.annotation.Body
import io.micronaut.http.annotation.Delete
import io.micronaut.http.annotation.Get
import io.micronaut.http.annotation.Header
import io.micronaut.http.annotation.Patch
import io.micronaut.http.annotation.PathVariable
import io.micronaut.http.annotation.Post
import io.micronaut.http.annotation.QueryValue
import io.micronaut.http.client.annotation.Client
import io.micronaut.http.client.exceptions.HttpClientResponseException
import io.micronaut.test.extensions.kotest5.annotation.MicronautTest
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.toList
import java.math.BigDecimal
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

@MicronautTest(transactional = false)
class PanelControllerTest(
    private val userRepo: UserRepository,
    private val accountRepo: AccountRepository,
    private val itemRepo: ItemRepository,
    private val categoryRepo: CategoryRepository,
    private val groupRepo: CategoryGroupRepository,
    private val authClient: AuthClient,
    private val panelClient: PanelClient
) : DescribeSpec({

        val users = HashMap<String, User>()
        val accounts = HashMap<String, Account>()

        beforeSpec {
            itemRepo.deleteAll()
            categoryRepo.deleteAll()
            groupRepo.deleteAll()
            accountRepo.deleteAll()
            userRepo.deleteAll()
            val userList =
                listOf("admin", "donald")
                    .associateWith { userRepo.save(fakeUsers().getValue(it)) }
            users.putAll(userList)
            userList.forEach { (username, user) ->
                accounts[username] = accountRepo.save(Account("Checking", "USD", AccountType.CHECKING, user.id!!))
            }
        }

        beforeContainer { itemRepo.deleteAll() }

        describe("panel operations - show panel") {
            val testUsername = "admin"
            val userId = users.getValue(testUsername).id!!
            val accountId = accounts.getValue(testUsername).id!!
            val token = authCookie(authClient, testUsername)
            val totalItems = 10
            val actualPeriod = YearMonth.now()
            val periodFmt = DateTimeFormatter.ofPattern("yyyy-MM")

            fakeItems(userId, accountId, totalItems / 2)
                .mapIndexed { idx, item ->
                    item.apply {
                        value = BigDecimal(if (idx % 2 == 0) 500 else 300)
                        period = actualPeriod.toPeriod()
                        itemType = if (idx % 2 == 0) ItemType.EXPENSE else ItemType.INCOME
                    }
                }.let { items -> itemRepo.saveAll(items + items).collect() }

            it("show empty panel (past search)") {
                val result = panelClient.panel(token, "2020-01")

                result.body
                    .get()
                    .items.size shouldBe 0
                result.body
                    .get()
                    .stats.size shouldBe 0
                result.body.get().period shouldBe YearMonth.of(2020, 1)
                result.body.get().total shouldBe BalanceSummary()
                result.body.get().diff shouldBe BalancePercent()
            }

            it("show panel") {
                val result = panelClient.panel(token, actualPeriod.format(periodFmt))

                result.body
                    .get()
                    .items.size shouldBe totalItems
                result.body
                    .get()
                    .stats.size shouldBe (totalItems / 2)
                result.body.get().period shouldBe actualPeriod
                result.body.get().total shouldBe BalanceSummary(BigDecimal(3000), BigDecimal(1200))
                result.body.get().diff shouldBe BalancePercent()
            }
        }

        describe("panel operations - edit panel") {
            val testUsername = "admin"
            val userId = users.getValue(testUsername).id!!
            val accountId = accounts.getValue(testUsername).id!!
            val token = authCookie(authClient, testUsername)
            val actualPeriod = YearMonth.now()

            afterEach { itemRepo.deleteAll() }

            it("adding item") {
                val desc = "Some Item"
                val addedItem = ItemBody(actualPeriod, desc, BigDecimal("9.99"), ItemType.EXPENSE, accountId)
                val result = panelClient.addItem(token, addedItem)

                result.status shouldBe HttpStatus.OK

                val item =
                    itemRepo.findOne { root, cb ->
                        cb.equal(root.get<String>("description"), desc)
                    }

                item?.period shouldBe actualPeriod.toPeriod()
                item?.value shouldBe BigDecimal("9.99")
            }

            it("edit item") {
                val newDesc = "Other description"
                val item =
                    itemRepo.save(
                        Item(
                            "Some Item",
                            BigDecimal("9.99"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            userId,
                            accountId
                        )
                    )
                val editedItem = ItemBody(actualPeriod, newDesc, BigDecimal("19.99"), ItemType.EXPENSE, accountId)
                val result = panelClient.editItem(token, item.id!!, editedItem)

                result.status shouldBe HttpStatus.OK

                val foundItem =
                    itemRepo.findOne { root, cb ->
                        cb.equal(root.get<String>("description"), newDesc)
                    }

                foundItem?.period shouldBe actualPeriod.toPeriod()
                foundItem?.value shouldBe BigDecimal("19.99")
            }

            it("invalid edit item") {
                val item =
                    itemRepo.save(
                        Item(
                            "Some Item",
                            BigDecimal("9.99"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            userId,
                            accountId
                        )
                    )
                val editedItem =
                    ItemBody(actualPeriod, "Other description", BigDecimal("19.99"), ItemType.EXPENSE, accountId)
                val result = panelClient.editItem(token, item.id!! + 1, editedItem) // non existent id

                result.status shouldBe HttpStatus.NOT_FOUND
            }

            it("remove item") {
                val item =
                    itemRepo.save(
                        Item(
                            "Some Item",
                            BigDecimal("9.99"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            userId,
                            accountId
                        )
                    )
                val result = panelClient.removeItem(token, item.id!!)

                result.status shouldBe HttpStatus.OK

                itemRepo.findById(item.id!!) shouldBe null
            }

            it("invalid remove item") {
                val item =
                    itemRepo.save(
                        Item(
                            "Some Item",
                            BigDecimal("9.99"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            userId,
                            accountId
                        )
                    )
                val result = panelClient.removeItem(token, item.id!! + 1) // non existent id

                result.status shouldBe HttpStatus.NOT_FOUND
            }

            it("copy items to next month") {
                val totalItems = 5
                val totalItemsNextMonth = 2
                val actualItems =
                    fakeItems(userId, accountId, totalItems).map { item ->
                        item.apply {
                            value = BigDecimal(500)
                            period = actualPeriod.toPeriod()
                        }
                    }
                val nextItems =
                    actualItems.take(totalItemsNextMonth).map {
                        it.copy(value = BigDecimal(300), period = actualPeriod.plusMonths(1).toPeriod())
                    }
                itemRepo.saveAll(nextItems).collect()

                val result =
                    panelClient.copyItems(
                        token,
                        actualItems.map {
                            ItemBody(
                                it.period.toPeriodMonth(),
                                it.description,
                                it.value,
                                ItemType.EXPENSE,
                                it.accountId
                            )
                        }
                    )

                result.status shouldBe HttpStatus.OK

                val foundItems =
                    itemRepo
                        .findAll { root, cb ->
                            cb.equal(root.get<String>("period"), actualPeriod.plusMonths(1).toPeriod())
                        }.toList()

                foundItems.size shouldBe (totalItems)
                foundItems.count { it.value < BigDecimal(400) } shouldBe totalItemsNextMonth
                foundItems.all { it.userId == userId } shouldBe true
            }
        }

        describe("panel operations - show report") {
            val testUsername = "admin"
            val userId = users.getValue(testUsername).id!!
            val accountId = accounts.getValue(testUsername).id!!
            val token = authCookie(authClient, testUsername)
            val totalItems = 5
            val expectedCols = 12
            val actualPeriod = YearMonth.now().withMonth(6)

            fakeItems(userId, accountId, totalItems)
                .mapIndexed { idx, item ->
                    item.apply {
                        value = BigDecimal(if (idx % 2 == 0) 500 else 300)
                        period = actualPeriod.plusMonths(if (idx % 2 == 0) 0 else 1).toPeriod()
                        itemType = ItemType.INCOME
                    }
                }.let { items -> itemRepo.saveAll(items + items).collect() }

            it("show empty report (past search)") {
                val result = panelClient.report(token, 2020)

                result.body
                    .get()
                    .columns.size shouldBe expectedCols
                result.body.get().rowIndex shouldBe emptyList()
                result.body.get().data shouldBe emptyList()
                result.body.get().colSummary shouldBe emptyList()
                result.body.get().colAverage shouldBe emptyList()
                result.body
                    .get()
                    .rowSummary.size shouldBe expectedCols
                result.body
                    .get()
                    .rowTrend.size shouldBe expectedCols
                result.body.get().total shouldBe BigDecimal.ZERO
            }

            it("show report") {
                val result = panelClient.report(token, actualPeriod.year)
                val body = result.body.get()
                val validColsValues = listOf(600, 1000).map { BigDecimal(it) }

                body.columns.size shouldBe expectedCols
                body.rowIndex.size shouldBe totalItems
                body.data.size shouldBe totalItems
                body.data
                    .flatMap { row -> row }
                    .filterNotNull()
                    .all { it in validColsValues } shouldBe true
                body.colSummary.all { it != null && it in validColsValues } shouldBe true
                body.colAverage.all { it != null && it in validColsValues } shouldBe true
                body.rowSummary[5] shouldBe BigDecimal(3000)
                body.rowSummary[6] shouldBe BigDecimal(1200)
                body.rowTrend.all { it <= BigDecimal(2100) } shouldBe true
                body.total shouldBe BigDecimal(4200)
            }
        }

        describe("panel operations - profile") {
            val testUsername = "donald"
            val token = authCookie(authClient, testUsername)

            it("show profile") {
                val result = panelClient.profile(token)

                result.status shouldBe HttpStatus.OK
                result.body.get().name shouldBe "Donald Duck"
                result.body.get().email shouldBe "donald@glomgold.com"
            }

            it("update profile") {
                val dto =
                    UpdateProfile(
                        "Donald D.",
                        "donald@glomgold.com",
                        Locale.US,
                        ZoneId.of("UTC")
                    )
                val result = panelClient.updateProfile(token, dto)

                result.status shouldBe HttpStatus.OK
                userRepo.findByUsername(testUsername)?.name shouldBe "Donald D."
            }

            it("update profile with duplicate email") {
                val dto =
                    UpdateProfile(
                        "Donald Duck",
                        "admin@glomgold.com",
                        Locale.US,
                        ZoneId.of("UTC")
                    )
                val ex =
                    shouldThrow<HttpClientResponseException> {
                        panelClient.updateProfile(token, dto)
                    }

                ex.status shouldBe HttpStatus.CONFLICT
            }

            it("list locales and timezones") {
                val locales = panelClient.locales(token)
                val timezones = panelClient.timezones(token)

                locales.status shouldBe HttpStatus.OK
                (locales.body.get().isNotEmpty()) shouldBe true
                timezones.status shouldBe HttpStatus.OK
                (timezones.body.get().isNotEmpty()) shouldBe true
            }
        }

        describe("panel operations - categories") {
            it("returns only the logged user's categories and groups") {
                val adminId = users.getValue("admin").id!!
                val donaldId = users.getValue("donald").id!!
                categoryRepo.save(Category("Admin category", userId = adminId))
                categoryRepo.save(Category("Donald category", userId = donaldId))
                groupRepo.save(CategoryGroup("Admin group", userId = adminId))
                groupRepo.save(CategoryGroup("Donald group", userId = donaldId))

                val donaldToken = authCookie(authClient, "donald")

                panelClient
                    .categories(donaldToken)
                    .body
                    .get()
                    .map { it.name } shouldBe listOf("Donald category")
                panelClient
                    .categoryGroups(donaldToken)
                    .body
                    .get()
                    .map { it.name } shouldBe listOf("Donald group")
            }
        }
    })

@Client("/api/panel")
interface PanelClient {
    @Get("/{?period}")
    suspend fun panel(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue period: String? = null
    ): HttpResponse<PanelInfo>

    @Get("/yearly-report{?year,byCategory}")
    suspend fun report(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue year: Int? = null,
        @QueryValue byCategory: Boolean? = null
    ): HttpResponse<PanelAnnualReport>

    @Post("/add-item")
    suspend fun addItem(
        @Header(HttpHeaders.COOKIE) auth: String,
        @Body item: ItemBody
    ): HttpResponse<Unit>

    @Patch("/edit-item/{id}")
    suspend fun editItem(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable id: Long,
        @Body item: ItemBody
    ): HttpResponse<Unit>

    @Delete("/remove-item/{id}")
    suspend fun removeItem(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable id: Long
    ): HttpResponse<Unit>

    @Post("/copy-items")
    suspend fun copyItems(
        @Header(HttpHeaders.COOKIE) auth: String,
        @Body items: List<ItemBody>
    ): HttpResponse<Unit>

    @Get("/profile")
    suspend fun profile(
        @Header(HttpHeaders.COOKIE) auth: String
    ): HttpResponse<ProfileInfo>

    @Patch("/profile")
    suspend fun updateProfile(
        @Header(HttpHeaders.COOKIE) auth: String,
        @Body dto: UpdateProfile
    ): HttpResponse<Unit>

    @Get("/locales")
    suspend fun locales(
        @Header(HttpHeaders.COOKIE) auth: String
    ): HttpResponse<List<String>>

    @Get("/timezones")
    suspend fun timezones(
        @Header(HttpHeaders.COOKIE) auth: String
    ): HttpResponse<List<String>>

    @Get("/categories")
    suspend fun categories(
        @Header(HttpHeaders.COOKIE) auth: String
    ): HttpResponse<List<CategoryCommand>>

    @Get("/category-groups")
    suspend fun categoryGroups(
        @Header(HttpHeaders.COOKIE) auth: String
    ): HttpResponse<List<CategoryGroupCommand>>
}