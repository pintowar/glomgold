package io.github.pintowar.glomgold.controller.panel

import io.github.pintowar.glomgold.controller.AuthClient
import io.github.pintowar.glomgold.dto.BalancePercent
import io.github.pintowar.glomgold.dto.BalanceSummary
import io.github.pintowar.glomgold.dto.CategoryCommand
import io.github.pintowar.glomgold.dto.CategoryGroupCommand
import io.github.pintowar.glomgold.dto.ChangePassword
import io.github.pintowar.glomgold.dto.ItemBody
import io.github.pintowar.glomgold.dto.PanelAnnualReport
import io.github.pintowar.glomgold.dto.PanelInfo
import io.github.pintowar.glomgold.dto.PanelOverallReport
import io.github.pintowar.glomgold.dto.ProfileInfo
import io.github.pintowar.glomgold.dto.UpdateProfile
import io.github.pintowar.glomgold.dto.YearlySummary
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

            afterEach {
                itemRepo.deleteAll()
                categoryRepo.deleteAll()
            }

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

            it("adding item validates account and category ownership") {
                val donaldId = users.getValue("donald").id!!
                val donaldAccountId = accounts.getValue("donald").id!!
                val donaldCategory = categoryRepo.save(Category("Donald cat", userId = donaldId))
                val adminCategory = categoryRepo.save(Category("Admin cat", userId = userId))

                shouldThrow<HttpClientResponseException> {
                    panelClient.addItem(
                        token,
                        ItemBody(actualPeriod, "No account", BigDecimal.ONE, ItemType.EXPENSE, null)
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                shouldThrow<HttpClientResponseException> {
                    panelClient.addItem(
                        token,
                        ItemBody(actualPeriod, "Foreign account", BigDecimal.ONE, ItemType.EXPENSE, donaldAccountId)
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                shouldThrow<HttpClientResponseException> {
                    panelClient.addItem(
                        token,
                        ItemBody(
                            actualPeriod,
                            "Foreign cat",
                            BigDecimal.ONE,
                            ItemType.EXPENSE,
                            accountId,
                            donaldCategory.id
                        )
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                panelClient
                    .addItem(
                        token,
                        ItemBody(
                            actualPeriod,
                            "Own cat",
                            BigDecimal.ONE,
                            ItemType.EXPENSE,
                            accountId,
                            adminCategory.id
                        )
                    ).status shouldBe HttpStatus.OK

                val saved =
                    itemRepo.findOne { root, cb ->
                        cb.equal(root.get<String>("description"), "Own cat")
                    }
                saved?.categoryId shouldBe adminCategory.id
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

            it("edit item validates item and category ownership") {
                val donaldId = users.getValue("donald").id!!
                val donaldAccountId = accounts.getValue("donald").id!!
                val donaldCategory = categoryRepo.save(Category("Donald cat", userId = donaldId))
                val adminCategory = categoryRepo.save(Category("Admin cat", userId = userId))
                val adminItem =
                    itemRepo.save(
                        Item("Mine", BigDecimal("10"), ItemType.EXPENSE, actualPeriod.toPeriod(), userId, accountId)
                    )
                val donaldItem =
                    itemRepo.save(
                        Item(
                            "Theirs",
                            BigDecimal("10"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            donaldId,
                            donaldAccountId
                        )
                    )

                shouldThrow<HttpClientResponseException> {
                    panelClient.editItem(
                        token,
                        adminItem.id!!,
                        ItemBody(
                            actualPeriod,
                            "Mine 2",
                            BigDecimal("20"),
                            ItemType.EXPENSE,
                            accountId,
                            donaldCategory.id
                        )
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                itemRepo.findById(adminItem.id!!)!!.description shouldBe "Mine"

                panelClient
                    .editItem(
                        token,
                        donaldItem.id!!,
                        ItemBody(actualPeriod, "Hacked", BigDecimal("20"), ItemType.EXPENSE, accountId)
                    ).status shouldBe HttpStatus.NOT_FOUND
                itemRepo.findById(donaldItem.id!!)!!.description shouldBe "Theirs"

                panelClient
                    .editItem(
                        token,
                        adminItem.id!!,
                        ItemBody(
                            actualPeriod,
                            "Mine 3",
                            BigDecimal("30"),
                            ItemType.EXPENSE,
                            accountId,
                            adminCategory.id
                        )
                    ).status shouldBe HttpStatus.OK
                itemRepo.findById(adminItem.id!!)!!.let {
                    it.description shouldBe "Mine 3"
                    it.value shouldBe BigDecimal("30")
                    it.categoryId shouldBe adminCategory.id
                }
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

            it("hides another user's item on removal") {
                val donaldId = users.getValue("donald").id!!
                val donaldAccountId = accounts.getValue("donald").id!!
                val item =
                    itemRepo.save(
                        Item(
                            "Theirs",
                            BigDecimal("10"),
                            ItemType.EXPENSE,
                            actualPeriod.toPeriod(),
                            donaldId,
                            donaldAccountId
                        )
                    )

                panelClient.removeItem(token, item.id!!).status shouldBe HttpStatus.NOT_FOUND
                itemRepo.findById(item.id!!)?.description shouldBe "Theirs"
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

            it("copy items requires owned account and category") {
                val donaldId = users.getValue("donald").id!!
                val donaldAccountId = accounts.getValue("donald").id!!
                val donaldCategory = categoryRepo.save(Category("Donald cat", userId = donaldId))
                val adminCategory = categoryRepo.save(Category("Admin cat", userId = userId))

                shouldThrow<HttpClientResponseException> {
                    panelClient.copyItems(
                        token,
                        listOf(ItemBody(actualPeriod, "No account", BigDecimal.TEN, ItemType.EXPENSE, null))
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                shouldThrow<HttpClientResponseException> {
                    panelClient.copyItems(
                        token,
                        listOf(
                            ItemBody(
                                actualPeriod,
                                "Foreign account",
                                BigDecimal.TEN,
                                ItemType.EXPENSE,
                                donaldAccountId
                            )
                        )
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST
                shouldThrow<HttpClientResponseException> {
                    panelClient.copyItems(
                        token,
                        listOf(
                            ItemBody(
                                actualPeriod,
                                "Foreign cat",
                                BigDecimal.TEN,
                                ItemType.EXPENSE,
                                accountId,
                                donaldCategory.id
                            )
                        )
                    )
                }.status shouldBe HttpStatus.BAD_REQUEST

                val result =
                    panelClient.copyItems(
                        token,
                        listOf(
                            ItemBody(
                                actualPeriod,
                                "Own cat",
                                BigDecimal.TEN,
                                ItemType.EXPENSE,
                                accountId,
                                adminCategory.id
                            )
                        )
                    )
                result.status shouldBe HttpStatus.OK

                val copied =
                    itemRepo.findOne { root, cb ->
                        cb.equal(root.get<String>("description"), "Own cat")
                    }
                copied?.period shouldBe actualPeriod.plusMonths(1).toPeriod()
                copied?.categoryId shouldBe adminCategory.id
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

        describe("panel operations - filters and overall report") {
            val adminId = users.getValue("admin").id!!
            val adminAccountId = accounts.getValue("admin").id!!
            val token = authCookie(authClient, "admin")

            suspend fun saveAccount(name: String): Account =
                accountRepo.save(Account(name, "USD", AccountType.CHECKING, adminId))

            suspend fun saveItem(
                period: YearMonth,
                description: String,
                value: BigDecimal,
                itemType: ItemType,
                accountId: Long = adminAccountId
            ) = itemRepo.save(Item(description, value, itemType, period.toPeriod(), adminId, accountId))

            afterEach {
                itemRepo.deleteAll()
                accountRepo
                    .findByUserIdOrderByIdAsc(adminId)
                    .toList()
                    .filter { it.id != adminAccountId }
                    .forEach { accountRepo.delete(it) }
            }

            it("defaults to the current period") {
                val body = panelClient.panel(token).body.get()

                body.period shouldBe YearMonth.now()
                body.items shouldBe emptyList()
                body.total shouldBe BalanceSummary()
            }

            it("filters panel by account and computes the percentage diff") {
                val period = YearMonth.of(2024, 5)
                val previous = period.minusMonths(1)
                val extraAccount = saveAccount("Savings")

                saveItem(previous, "Previous expense", BigDecimal("100"), ItemType.EXPENSE)
                saveItem(previous, "Previous income", BigDecimal("200"), ItemType.INCOME)
                saveItem(period, "Expense", BigDecimal("150"), ItemType.EXPENSE)
                saveItem(period, "Income", BigDecimal("300"), ItemType.INCOME)
                saveItem(period, "Extra expense", BigDecimal("999"), ItemType.EXPENSE, extraAccount.id!!)

                val filtered =
                    panelClient
                        .panel(
                            token,
                            period.format(DateTimeFormatter.ofPattern("yyyy-MM")),
                            adminAccountId
                        ).body
                        .get()

                filtered.period shouldBe period
                filtered.items.size shouldBe 2
                filtered.items.all { it.accountId == adminAccountId } shouldBe true
                filtered.total shouldBe BalanceSummary(BigDecimal("150"), BigDecimal("300"))
                filtered.diff.expense.compareTo(BigDecimal("0.5")) shouldBe 0
                filtered.diff.income.compareTo(BigDecimal("0.5")) shouldBe 0
                filtered.diff.balance.compareTo(BigDecimal("0.5")) shouldBe 0

                val unfiltered =
                    panelClient.panel(token, period.format(DateTimeFormatter.ofPattern("yyyy-MM"))).body.get()

                unfiltered.items.size shouldBe 3
                unfiltered.total shouldBe BalanceSummary(BigDecimal("1149"), BigDecimal("300"))

                panelClient
                    .panel(token, period.format(DateTimeFormatter.ofPattern("yyyy-MM")), accounts.getValue("donald").id)
                    .body
                    .get()
                    .items shouldBe emptyList()
            }

            it("returns zero percentage when the previous amount is zero") {
                val period = YearMonth.of(2024, 6)
                val previous = period.minusMonths(1)

                saveItem(previous, "Previous income", BigDecimal("100"), ItemType.INCOME)
                saveItem(period, "Expense", BigDecimal("50"), ItemType.EXPENSE)
                saveItem(period, "Income", BigDecimal("200"), ItemType.INCOME)

                val body =
                    panelClient.panel(token, period.format(DateTimeFormatter.ofPattern("yyyy-MM"))).body.get()

                body.diff.expense shouldBe BigDecimal.ZERO
                body.diff.income.compareTo(BigDecimal.ONE) shouldBe 0
                body.diff.balance.compareTo(BigDecimal("0.5")) shouldBe 0
            }

            it("returns an empty overall report when there are no items") {
                val result = panelClient.overallReport(token)

                result.status shouldBe HttpStatus.OK
                result.body.get().let {
                    it.years shouldBe emptyList()
                    it.heatmap shouldBe emptyList()
                    it.totalExpense shouldBe BigDecimal.ZERO
                    it.totalIncome shouldBe BigDecimal.ZERO
                    it.totalBalance shouldBe BigDecimal.ZERO
                    it.activeMonths shouldBe 0
                    it.avgMonthlyExpense shouldBe BigDecimal.ZERO
                }
            }

            it("aggregates yearly summaries and heatmap and filters by account") {
                val extraAccount = saveAccount("Savings")
                saveItem(YearMonth.of(2024, 1), "Jan expense", BigDecimal("100"), ItemType.EXPENSE)
                saveItem(YearMonth.of(2024, 1), "Jan income", BigDecimal("500"), ItemType.INCOME)
                saveItem(YearMonth.of(2024, 2), "Feb expense", BigDecimal("200"), ItemType.EXPENSE)
                saveItem(YearMonth.of(2025, 3), "Mar income", BigDecimal("700"), ItemType.INCOME)
                saveItem(YearMonth.of(2024, 1), "Extra expense", BigDecimal("50"), ItemType.EXPENSE, extraAccount.id!!)

                val all = panelClient.overallReport(token).body.get()

                all.years.map { it.year } shouldBe listOf(2024, 2025)
                all.years.first { it.year == 2024 }.let {
                    it.expense shouldBe BigDecimal("350")
                    it.income shouldBe BigDecimal("500")
                    it.months shouldBe 2
                }
                all.years.first { it.year == 2025 }.let {
                    it.expense shouldBe BigDecimal.ZERO
                    it.income shouldBe BigDecimal("700")
                    it.months shouldBe 1
                }
                all.heatmap.map { Triple(it.year, it.month, it.balance) } shouldBe
                    listOf(
                        Triple(2024, 1, BigDecimal("350")),
                        Triple(2024, 2, BigDecimal("-200")),
                        Triple(2025, 3, BigDecimal("700"))
                    )
                all.totalExpense shouldBe BigDecimal("350")
                all.totalIncome shouldBe BigDecimal("1200")
                all.totalBalance shouldBe BigDecimal("850")
                all.activeMonths shouldBe 3
                all.avgMonthlyExpense shouldBe BigDecimal("116.67")

                val extra = panelClient.overallReport(token, extraAccount.id!!).body.get()

                extra.years shouldBe
                    listOf(
                        YearlySummary(2024, BigDecimal("50"), BigDecimal.ZERO, 1)
                    )
                extra.heatmap.map { Triple(it.year, it.month, it.balance) } shouldBe
                    listOf(Triple(2024, 1, BigDecimal("-50")))
                extra.totalExpense shouldBe BigDecimal("50")
                extra.totalIncome shouldBe BigDecimal.ZERO
                extra.totalBalance shouldBe BigDecimal("-50")
                extra.activeMonths shouldBe 1
                extra.avgMonthlyExpense shouldBe BigDecimal("50.00")
            }
        }

        describe("panel operations - report filters") {
            suspend fun createUser(
                username: String,
                locale: Locale = Locale.US
            ): Pair<User, Account> {
                val user =
                    userRepo.save(
                        User(
                            username = username,
                            name = "Report User",
                            email = "$username@glomgold.com",
                            locale = locale
                        ).apply { applyPassword(username) }
                    )
                val account =
                    accountRepo.save(Account("Main", "USD", AccountType.CHECKING, user.id!!))
                return user to account
            }

            afterEach {
                itemRepo.deleteAll()
                categoryRepo.deleteAll()
                groupRepo.deleteAll()
                listOf("reportuser", "reportpt").forEach { username ->
                    userRepo.findByUsername(username)?.let { userRepo.delete(it) }
                }
            }

            it("filters report by type and account and ignores unknown types") {
                val (user, main) = createUser("reportuser")
                val savings = accountRepo.save(Account("Savings", "USD", AccountType.CHECKING, user.id!!))

                itemRepo
                    .saveAll(
                        listOf(
                            Item(
                                "Food",
                                BigDecimal("100"),
                                ItemType.EXPENSE,
                                YearMonth.of(2024, 1).toPeriod(),
                                user.id!!,
                                main.id!!
                            ),
                            Item(
                                "Salary",
                                BigDecimal("500"),
                                ItemType.INCOME,
                                YearMonth.of(2024, 2).toPeriod(),
                                user.id!!,
                                main.id!!
                            ),
                            Item(
                                "Food",
                                BigDecimal("200"),
                                ItemType.EXPENSE,
                                YearMonth.of(2024, 3).toPeriod(),
                                user.id!!,
                                main.id!!
                            ),
                            Item(
                                "Rent",
                                BigDecimal("300"),
                                ItemType.EXPENSE,
                                YearMonth.of(2024, 1).toPeriod(),
                                user.id!!,
                                savings.id!!
                            ),
                            Item(
                                "Bonus",
                                BigDecimal("50"),
                                ItemType.INCOME,
                                YearMonth.of(2024, 1).toPeriod(),
                                user.id!!,
                                savings.id!!
                            )
                        )
                    ).collect()
                val token = authCookie(authClient, "reportuser")

                val expenses =
                    panelClient
                        .report(token, 2024, type = "EXPENSE", accountId = main.id!!)
                        .body
                        .get()

                expenses.rowIndex shouldBe listOf("Food")
                expenses.data[0][0] shouldBe BigDecimal("-100")
                expenses.data[0][2] shouldBe BigDecimal("-200")
                expenses.total shouldBe BigDecimal("-300")

                val all = panelClient.report(token, 2024, type = "INVALID").body.get()

                all.rowIndex shouldBe listOf("Bonus", "Food", "Rent", "Salary")
                all.total shouldBe BigDecimal("-50")
            }

            it("groups report by category with localized uncategorized labels") {
                val (user, account) = createUser("reportuser")
                val food = categoryRepo.save(Category("Food", userId = user.id!!))
                val salary = categoryRepo.save(Category("Salary", userId = user.id!!))
                itemRepo
                    .saveAll(
                        listOf(
                            Item(
                                "Groceries",
                                BigDecimal("100"),
                                ItemType.EXPENSE,
                                YearMonth.of(2024, 1).toPeriod(),
                                user.id!!,
                                account.id!!,
                                categoryId = food.id
                            ),
                            Item(
                                "Monthly",
                                BigDecimal("500"),
                                ItemType.INCOME,
                                YearMonth.of(2024, 2).toPeriod(),
                                user.id!!,
                                account.id!!,
                                categoryId = salary.id
                            ),
                            Item(
                                "Gift",
                                BigDecimal("50"),
                                ItemType.INCOME,
                                YearMonth.of(2024, 3).toPeriod(),
                                user.id!!,
                                account.id!!,
                                categoryId = null
                            )
                        )
                    ).collect()
                val token = authCookie(authClient, "reportuser")

                val full = panelClient.report(token, 2024, byCategory = true).body.get()

                full.rowIndex shouldBe listOf("Food", "Salary", "Uncategorized")
                full.data[0][0] shouldBe BigDecimal("-100")
                full.data[1][1] shouldBe BigDecimal("500")
                full.data[2][2] shouldBe BigDecimal("50")
                full.total shouldBe BigDecimal("450")

                val onlyExpenses =
                    panelClient.report(token, 2024, type = "EXPENSE", byCategory = true).body.get()

                onlyExpenses.rowIndex shouldBe listOf("Food")
                onlyExpenses.total shouldBe BigDecimal("-100")

                val (ptUser, ptAccount) = createUser("reportpt", Locale.of("pt", "BR"))
                itemRepo.save(
                    Item(
                        "Gift",
                        BigDecimal("50"),
                        ItemType.INCOME,
                        YearMonth.of(2024, 3).toPeriod(),
                        ptUser.id!!,
                        ptAccount.id!!
                    )
                )
                val ptToken = authCookie(authClient, "reportpt")

                panelClient
                    .report(ptToken, 2024, byCategory = true)
                    .body
                    .get()
                    .rowIndex shouldBe listOf("Sem categoria")
            }

            it("computes a linear trend when three or more months have values") {
                val (user, account) = createUser("reportuser")
                itemRepo
                    .saveAll(
                        listOf(1 to BigDecimal("100"), 2 to BigDecimal("200"), 3 to BigDecimal("300"))
                            .map { (month, value) ->
                                Item(
                                    "Salary",
                                    value,
                                    ItemType.INCOME,
                                    YearMonth.of(2024, month).toPeriod(),
                                    user.id!!,
                                    account.id!!
                                )
                            }
                    ).collect()
                val token = authCookie(authClient, "reportuser")

                val body = panelClient.report(token, 2024).body.get()

                body.rowIndex shouldBe listOf("Salary")
                body.rowSummary[0] shouldBe BigDecimal("100")
                body.rowSummary[1] shouldBe BigDecimal("200")
                body.rowSummary[2] shouldBe BigDecimal("300")
                body.rowTrend.size shouldBe 12
                body.rowTrend.zipWithNext().all { (a, b) -> b > a } shouldBe true
            }
        }

        describe("panel operations - password and missing user") {
            afterEach {
                itemRepo.deleteAll()
                listOf("pwduser", "panel-ghost").forEach { username ->
                    userRepo.findByUsername(username)?.let { userRepo.delete(it) }
                }
            }

            it("changes password and rejects the wrong current password") {
                userRepo.save(
                    User(
                        username = "pwduser",
                        name = "Password User",
                        email = "pwduser@glomgold.com"
                    ).apply { applyPassword("pwduser") }
                )
                val token = authCookie(authClient, "pwduser")

                panelClient
                    .changePassword(token, ChangePassword("pwduser", "newpass"))
                    .status shouldBe HttpStatus.OK
                val stored = userRepo.findByUsername("pwduser")!!
                stored.checkPassword("newpass") shouldBe true
                stored.checkPassword("pwduser") shouldBe false

                panelClient
                    .changePassword(token, ChangePassword("wrong", "another"))
                    .status shouldBe HttpStatus.NOT_MODIFIED
                userRepo.findByUsername("pwduser")!!.checkPassword("newpass") shouldBe true
            }

            it("returns not found for profile operations when the user no longer exists") {
                val ghost =
                    userRepo.save(
                        User(
                            username = "panel-ghost",
                            name = "Ghost",
                            email = "panel-ghost@glomgold.com"
                        ).apply { applyPassword("panel-ghost") }
                    )
                val token = authCookie(authClient, "panel-ghost")
                userRepo.delete(ghost)

                panelClient.profile(token).status shouldBe HttpStatus.NOT_FOUND
                panelClient
                    .updateProfile(
                        token,
                        UpdateProfile("Ghost", "panel-ghost@glomgold.com", Locale.US, ZoneId.of("UTC"))
                    ).status shouldBe HttpStatus.NOT_FOUND
            }
        }

        describe("panel operations - item lookup and removal") {
            val adminId = users.getValue("admin").id!!
            val adminAccountId = accounts.getValue("admin").id!!
            val donaldId = users.getValue("donald").id!!
            val donaldAccountId = accounts.getValue("donald").id!!
            val token = authCookie(authClient, "admin")

            afterEach { itemRepo.deleteAll() }

            it("suggests distinct descriptions for the caller") {
                val period = YearMonth.now().toPeriod()
                itemRepo
                    .saveAll(
                        listOf(
                            Item("Coffee", BigDecimal.TEN, ItemType.EXPENSE, period, adminId, adminAccountId),
                            Item("Coffee Shop", BigDecimal.TEN, ItemType.EXPENSE, period, adminId, adminAccountId),
                            Item("Coffee", BigDecimal.TEN, ItemType.INCOME, period, adminId, adminAccountId),
                            Item("Donald Coffee", BigDecimal.TEN, ItemType.EXPENSE, period, donaldId, donaldAccountId)
                        )
                    ).collect()

                panelClient.itemComplete(token).body.get() shouldBe emptyList()
                panelClient
                    .itemComplete(token, "cof")
                    .body
                    .get()
                    .toSet() shouldBe
                    setOf("Coffee", "Coffee Shop")
                panelClient
                    .itemComplete(token, "")
                    .body
                    .get()
                    .toSet() shouldBe
                    setOf("Coffee", "Coffee Shop")
            }

            it("removes selected items in a period and rejects missing selections") {
                val period = YearMonth.of(2024, 7)
                val kept =
                    itemRepo.save(
                        Item("Keep", BigDecimal.TEN, ItemType.EXPENSE, period.toPeriod(), adminId, adminAccountId)
                    )
                val remove1 =
                    itemRepo.save(
                        Item("Remove 1", BigDecimal.TEN, ItemType.EXPENSE, period.toPeriod(), adminId, adminAccountId)
                    )
                val remove2 =
                    itemRepo.save(
                        Item("Remove 2", BigDecimal.TEN, ItemType.EXPENSE, period.toPeriod(), adminId, adminAccountId)
                    )
                val otherPeriod =
                    itemRepo.save(
                        Item(
                            "Other period",
                            BigDecimal.TEN,
                            ItemType.EXPENSE,
                            period.plusMonths(1).toPeriod(),
                            adminId,
                            adminAccountId
                        )
                    )
                val donaldItem =
                    itemRepo.save(
                        Item("Donald", BigDecimal.TEN, ItemType.EXPENSE, period.toPeriod(), donaldId, donaldAccountId)
                    )

                panelClient
                    .removeItems(
                        token,
                        "2024-07",
                        listOf(remove1.id!!, remove2.id!!, donaldItem.id!!, otherPeriod.id!!)
                    ).status shouldBe HttpStatus.OK

                itemRepo.findById(remove1.id!!) shouldBe null
                itemRepo.findById(remove2.id!!) shouldBe null
                itemRepo.findById(kept.id!!)?.description shouldBe "Keep"
                itemRepo.findById(donaldItem.id!!)?.description shouldBe "Donald"
                itemRepo.findById(otherPeriod.id!!)?.description shouldBe "Other period"

                panelClient.removeItems(token, "2024-07", null).status shouldBe HttpStatus.NOT_FOUND
                panelClient.removeItems(token, "2024-07", listOf(donaldItem.id!!)).status shouldBe
                    HttpStatus.NOT_FOUND
                panelClient.removeItems(token, "2024-08", listOf(kept.id!!)).status shouldBe HttpStatus.NOT_FOUND
            }
        }
    })

@Client("/api/panel")
interface PanelClient {
    @Get("/{?period,accountId}")
    suspend fun panel(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue period: String? = null,
        @QueryValue accountId: Long? = null
    ): HttpResponse<PanelInfo>

    @Get("/yearly-report{?year,type,accountId,byCategory}")
    suspend fun report(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue year: Int? = null,
        @QueryValue type: String? = null,
        @QueryValue accountId: Long? = null,
        @QueryValue byCategory: Boolean? = null
    ): HttpResponse<PanelAnnualReport>

    @Get("/overall-report{?accountId}")
    suspend fun overallReport(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue accountId: Long? = null
    ): HttpResponse<PanelOverallReport>

    @Get("/item-complete{?description}")
    suspend fun itemComplete(
        @Header(HttpHeaders.COOKIE) auth: String,
        @QueryValue description: String? = null
    ): HttpResponse<List<String>>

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

    @Delete("/remove-items/{period}{?ids}")
    suspend fun removeItems(
        @Header(HttpHeaders.COOKIE) auth: String,
        @PathVariable period: String,
        @QueryValue ids: List<Long>? = null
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

    @Post("/profile/password")
    suspend fun changePassword(
        @Header(HttpHeaders.COOKIE) auth: String,
        @Body dto: ChangePassword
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