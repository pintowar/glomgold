package io.github.pintowar.glomgold.controller.admin

import dev.mokkery.mock
import io.github.pintowar.glomgold.controller.AuthClient
import io.github.pintowar.glomgold.dto.ItemCommand
import io.github.pintowar.glomgold.dto.RefinePaginateQuery
import io.github.pintowar.glomgold.dto.toCommand
import io.github.pintowar.glomgold.model.Account
import io.github.pintowar.glomgold.model.AccountType
import io.github.pintowar.glomgold.model.toPeriod
import io.github.pintowar.glomgold.repo.AccountRepository
import io.github.pintowar.glomgold.repo.CategoryRepository
import io.github.pintowar.glomgold.repo.ItemRepository
import io.github.pintowar.glomgold.repo.UserRepository
import io.kotest.core.spec.style.DescribeSpec
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import io.kotest.provided.authCookie
import io.kotest.provided.fakeItems
import io.kotest.provided.fakeUsers
import io.micronaut.http.HttpHeaders
import io.micronaut.http.HttpRequest
import io.micronaut.http.HttpResponse
import io.micronaut.http.annotation.Body
import io.micronaut.http.annotation.Delete
import io.micronaut.http.annotation.Get
import io.micronaut.http.annotation.Header
import io.micronaut.http.annotation.Patch
import io.micronaut.http.annotation.PathVariable
import io.micronaut.http.annotation.Post
import io.micronaut.http.annotation.RequestBean
import io.micronaut.http.client.annotation.Client
import io.micronaut.test.extensions.kotest5.annotation.MicronautTest
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.toList
import java.math.BigDecimal
import java.time.LocalDateTime
import java.time.YearMonth

@MicronautTest(transactional = false)
class ItemControllerTest(
    private val userRepo: UserRepository,
    private val accountRepo: AccountRepository,
    private val itemRepo: ItemRepository,
    private val itemClient: ItemClient,
    private val authClient: AuthClient
) : DescribeSpec({

        val testUsername = "admin"
        var accountId = 0L

        beforeSpec {
            itemRepo.deleteAll()
            accountRepo.deleteAll()
            userRepo.deleteAll()
            val admin = userRepo.save(fakeUsers().getValue(testUsername))
            accountId = accountRepo.save(Account("Checking", "USD", AccountType.CHECKING, admin.id!!)).id!!
        }

        describe("paginate 25 items") {
            val userId = userRepo.findByUsername("admin")?.id!!
            val totalItems = 25
            itemRepo.saveAll(fakeItems(userId, accountId, totalItems)).collect()
            val allItems = itemRepo.findAll().toList().sortedBy { it.id }

            val token = authCookie(authClient, testUsername)
            val req = mock<HttpRequest<Any>>()

            data class Page(
                val start: Int,
                val end: Int,
                val size: Int
            )
            listOf(
                Page(0, 10, 10),
                Page(10, 20, 10),
                Page(20, 30, 5)
            ).forEach { (start, end, size) ->
                it("returns page from $start to $end with size $size") {
                    itemClient.index(token, RefinePaginateQuery(req, start, end, "id", "ASC")).let { items ->
                        items.body.get().map { it.id } shouldBe (start until (start + size)).map { allItems[it].id }
                        items.body.get() shouldHaveSize size
                        items.header("X-Total-Count") shouldBe "$totalItems"
                    }
                }
            }
        }

        describe("save item") {
            val userId = userRepo.findByUsername("admin")?.id!!
            val token = authCookie(authClient, testUsername)

            fakeItems(userId, accountId, 5).forEach { item ->
                val resp =
                    itemClient
                        .create(token, item.toCommand())
                        .body
                        .get()
                        .toItem()

                resp.id.shouldNotBeNull()
                resp.version shouldBe 0
                resp.description shouldBe item.description
                resp.period shouldBe item.period
            }
        }

        describe("read item") {
            val userId = userRepo.findByUsername("admin")?.id!!
            val totalItems = 5
            itemRepo.saveAll(fakeItems(userId, accountId, totalItems)).collect()
            val allItems = itemRepo.findAll().toList()
            val token = authCookie(authClient, testUsername)

            allItems.forEach { item ->
                val resp =
                    itemClient
                        .read(token, item.id!!)
                        .body
                        .get()
                        .toItem()

                resp.id shouldBe item.id
                resp.version shouldBe 0
                resp.description shouldBe item.description
                resp.period shouldBe item.period
            }
        }

        describe("update item") {
            val userId = userRepo.findByUsername("admin")?.id!!
            val totalItems = 5
            itemRepo.saveAll(fakeItems(userId, accountId, totalItems)).collect()
            val allItems = itemRepo.findAll().toList()
            val token = authCookie(authClient, testUsername)

            allItems.forEach { item ->
                val now = YearMonth.now().toPeriod()
                val updatedItem =
                    item.apply {
                        description = "new desc"
                        value = BigDecimal(9.99)
                        period = now
                    }
                val resp =
                    itemClient
                        .update(token, item.id!!, updatedItem.toCommand())
                        .body
                        .get()
                        .toItem()

                resp.id shouldBe item.id
                resp.version shouldBe 1
                resp.description shouldBe "new desc"
                resp.period shouldBe now
                resp.value shouldBe BigDecimal("9.99")
            }
        }

        describe("admin period editing") {
            val controller =
                ItemController(
                    mock<ItemRepository>(),
                    mock<AccountRepository>(),
                    mock<CategoryRepository>()
                )
            val item =
                fakeItems(userId = 1L, accountId = 1L, numItems = 1)
                    .first()
                    .copy(period = LocalDateTime.of(2026, 9, 15, 14, 30))

            it("keeps an imported mid-month period when the year and month are unchanged") {
                val dto = item.toCommand().copy(year = 2026, month = 9)

                val updated = controller.updateEntityFromDto(item, dto)

                updated.period shouldBe LocalDateTime.of(2026, 9, 15, 14, 30)
            }

            it("resets the period when the admin moves the item to another month") {
                val dto = item.toCommand().copy(year = 2026, month = 10)

                val updated = controller.updateEntityFromDto(item, dto)

                updated.period shouldBe LocalDateTime.of(2026, 10, 1, 0, 0)
            }
        }

        describe("delete item") {
            val userId = userRepo.findByUsername("admin")?.id!!
            val totalItems = 5
            itemRepo.saveAll(fakeItems(userId, accountId, totalItems)).collect()
            val allItems = itemRepo.findAll().toList()
            val token = authCookie(authClient, testUsername)

            allItems.forEach { item ->
                val resp = itemClient.delete(token, item.id!!)
                resp shouldBe 1
            }

            itemRepo.count() shouldBe 0
        }
    })

@Client("/api/items")
interface ItemClient {
    @Get("/{?_start,_end,_sort,_order}")
    suspend fun index(
        @Header(HttpHeaders.COOKIE) auth: String,
        @RequestBean bean: RefinePaginateQuery
    ): HttpResponse<List<ItemCommand>>

    @Post("/")
    suspend fun create(
        @Header(HttpHeaders.COOKIE) auth: String,
        @Body cmd: ItemCommand
    ): HttpResponse<ItemCommand>

    @Get("/{id}")
    suspend fun read(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable id: Long
    ): HttpResponse<ItemCommand>

    @Patch("/{id}")
    suspend fun update(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable id: Long,
        @Body item: ItemCommand
    ): HttpResponse<ItemCommand>

    @Delete("/{id}")
    suspend fun delete(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable id: Long
    ): Int
}