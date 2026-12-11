package io.github.pintowar.glomgold.service

import io.github.pintowar.glomgold.dto.PanelAnnualReport
import io.github.pintowar.glomgold.dto.PanelInfo
import io.github.pintowar.glomgold.dto.PanelOverallReport
import io.github.pintowar.glomgold.model.ItemType
import io.github.pintowar.glomgold.model.toPeriod
import io.github.pintowar.glomgold.model.toPeriodMonth
import io.github.pintowar.glomgold.repo.CategoryRepository
import io.github.pintowar.glomgold.repo.ItemRepository
import io.github.pintowar.glomgold.repo.UserRepository
import jakarta.inject.Singleton
import kotlinx.coroutines.flow.toList
import org.nield.kotlinstatistics.average
import org.nield.kotlinstatistics.simpleRegression
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.YearMonth
import java.time.format.DateTimeFormatter

@Singleton
class PanelService(
    private val itemRepository: ItemRepository,
    private val categoryRepository: CategoryRepository,
    private val userRepository: UserRepository
) {
    private val formatter = DateTimeFormatter.ofPattern("MMM")

    suspend fun annualReport(
        userId: Long,
        year: Int,
        itemType: String,
        accountId: Long? = null,
        groupByCategory: Boolean = false
    ): PanelAnnualReport {
        val locale = userRepository.findById(userId)?.locale
        val pt = locale?.language?.equals("pt", ignoreCase = true) == true
        val uncategorized = if (pt) "Sem categoria" else "Uncategorized"
        val rows =
            if (groupByCategory) {
                val categoryNames = categoryRepository.listScoped(userId).toList().associate { it.id!! to it.name }
                itemRepository
                    .listByYear(year, userId, accountId, if (itemType.trim().isEmpty()) null else itemType)
                    .toList()
                    .map { item ->
                        Triple(
                            item.period.toPeriodMonth(),
                            item.categoryId?.let { categoryNames[it] } ?: uncategorized,
                            if (item.itemType == ItemType.EXPENSE) -item.value else item.value
                        )
                    }
            } else {
                val summary =
                    if (itemType.trim().isEmpty()) {
                        itemRepository.yearSummary(year, userId, accountId)
                    } else {
                        itemRepository.yearSummary(year, itemType, userId, accountId)
                    }
                summary.toList().map { Triple(it.period, it.description, it.value) }
            }

        val table =
            rows
                .groupingBy { it.first to it.second }
                .fold(BigDecimal.ZERO) { acc, it -> acc + it.third }

        val columns: List<YearMonth> = (1..12).map { YearMonth.of(year, it) }
        val rowIndex: Set<String> = table.keys.map { (_, desc) -> desc }.toSortedSet()
        val data = rowIndex.map { desc -> columns.map { table[it to desc] } }

        val rowSummary =
            columns.indices.map { col ->
                rowIndex.indices.map { row -> data[row][col] }.fold(null, ::nullableSum)
            }
        val colSummary = data.map { it.fold(null, ::nullableSum) }
        val colAverage =
            colSummary
                .zip(data.map { row -> row.count { it != null } })
                .map { (sum, count) -> if (count == 0) null else sum?.divide(BigDecimal(count), RoundingMode.HALF_UP) }

        return PanelAnnualReport(
            columns.map { it.format(formatter) },
            rowIndex.toList(),
            data,
            rowSummary,
            calcTrend(rowSummary),
            colSummary,
            colAverage,
            colSummary.fold(null, ::nullableSum) ?: BigDecimal.ZERO
        )
    }

    suspend fun overallReport(
        userId: Long,
        accountId: Long? = null
    ): PanelOverallReport {
        val years = itemRepository.overallSummary(userId, accountId).toList()
        val heatmap = itemRepository.balanceHeatmap(userId, accountId).toList()

        val totalExpense = years.fold(BigDecimal.ZERO) { acc, it -> acc + it.expense }
        val totalIncome = years.fold(BigDecimal.ZERO) { acc, it -> acc + it.income }
        val activeMonths = years.fold(0) { acc, it -> acc + it.months }
        val avgMonthlyExpense =
            if (activeMonths == 0) {
                BigDecimal.ZERO
            } else {
                totalExpense.divide(BigDecimal(activeMonths), 2, RoundingMode.HALF_UP)
            }

        return PanelOverallReport(
            years,
            heatmap,
            totalExpense,
            totalIncome,
            totalIncome - totalExpense,
            activeMonths,
            avgMonthlyExpense
        )
    }

    suspend fun panelInfo(
        userId: Long,
        period: YearMonth,
        accountId: Long? = null
    ): PanelInfo {
        val periodSummary = itemRepository.periodSummary(period.toPeriod(), userId, accountId)
        val lastPeriodSummary = itemRepository.periodSummary(period.minusMonths(1).toPeriod(), userId, accountId)
        val diffPercent = periodSummary.percentDiff(lastPeriodSummary)

        return PanelInfo(
            period,
            itemRepository.listByPeriodAndAccount(period.toPeriod(), userId, accountId).toList(),
            itemRepository.monthSummary(period.toPeriod(), userId, accountId).toList(),
            periodSummary,
            diffPercent
        )
    }

    fun nullableSum(
        a: BigDecimal?,
        b: BigDecimal?
    ) = if (a == null) {
        b
    } else if (b == null) {
        a
    } else {
        a + b
    }

    fun calcTrend(values: List<BigDecimal?>) =
        if (values.count { it != null } > 2) {
            simpleRegression(values)
        } else {
            mean(values)
        }

    fun mean(values: List<BigDecimal?>) =
        values
            .filterNotNull()
            .let { valid ->
                if (valid.isEmpty()) {
                    values.indices.map { BigDecimal.ZERO }
                } else {
                    valid
                        .average()
                        .setScale(2, RoundingMode.HALF_DOWN)
                        .let { avg -> values.indices.map { avg } }
                }
            }

    fun simpleRegression(values: List<BigDecimal?>) =
        values
            .withIndex()
            .filter { (_, it) -> it != null }
            .simpleRegression(xSelector = { it.index }, ySelector = { it.value!! })
            .let { reg ->
                values.indices.map { reg.predict(it.toDouble()).toBigDecimal().setScale(2, RoundingMode.HALF_DOWN) }
            }
}