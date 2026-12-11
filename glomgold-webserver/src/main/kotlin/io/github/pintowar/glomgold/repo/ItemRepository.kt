package io.github.pintowar.glomgold.repo

import io.github.pintowar.glomgold.dto.BalanceSummary
import io.github.pintowar.glomgold.dto.ItemSummary
import io.github.pintowar.glomgold.dto.MonthlyBalance
import io.github.pintowar.glomgold.dto.YearlySummary
import io.github.pintowar.glomgold.model.Item
import io.github.pintowar.glomgold.model.ItemType
import io.micronaut.data.annotation.Id
import io.micronaut.data.annotation.Query
import io.micronaut.data.annotation.Version
import io.micronaut.data.model.query.builder.sql.Dialect
import io.micronaut.data.r2dbc.annotation.R2dbcRepository
import kotlinx.coroutines.flow.Flow
import java.math.BigDecimal
import java.time.LocalDateTime

@R2dbcRepository(dialect = Dialect.POSTGRES)
interface ItemRepository : EntityRepository<Item, Long> {
    @Query(
        """
        SELECT i.*
        FROM items i
        WHERE i.user_id = :userId AND i.account_id = :accountId
            AND i.period >= :periodStart AND i.period < :periodStart + INTERVAL '1 month'
        """
    )
    fun findByUserIdAndAccountIdAndPeriod(
        userId: Long,
        accountId: Long,
        periodStart: LocalDateTime
    ): Flow<Item>

    suspend fun findByIdAndUserId(
        id: Long,
        userId: Long
    ): Item?

    @Query(
        """
        SELECT i.*
        FROM items i
        WHERE i.id IN (:id) AND i.user_id = :userId
            AND i.period >= :periodStart AND i.period < :periodStart + INTERVAL '1 month'
        """
    )
    fun findByIdInAndPeriodAndUserId(
        id: List<Long>,
        periodStart: LocalDateTime,
        userId: Long
    ): Flow<Item>

    @Query(
        """
        SELECT i.*
        FROM items i
        WHERE i.period >= :periodStart AND i.period < :periodStart + INTERVAL '1 month' AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        ORDER BY i.period, i.created_at, i.description
        """
    )
    fun listByPeriodAndAccount(
        periodStart: LocalDateTime,
        userId: Long,
        accountId: Long?
    ): Flow<Item>

    @Query(
        """
        SELECT 
            date_trunc('month', i.period) as period, i.description, i.item_type, 
            sum(case when i.item_type = 'EXPENSE' THEN -i.value ELSE i.value END) as value
        FROM items i
        WHERE i.period >= :periodStart AND i.period < :periodStart + INTERVAL '1 month' AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        GROUP BY 1, i.description, i.item_type
        ORDER BY i.item_type, i.description
        """
    )
    fun monthSummary(
        periodStart: LocalDateTime,
        userId: Long,
        accountId: Long?
    ): Flow<ItemSummary>

    @Query(
        """
        SELECT 
            date_trunc('month', i.period) as period, i.description, i.item_type, 
            sum(case when i.item_type = 'EXPENSE' THEN -i.value ELSE i.value END) as value
        FROM items i
        WHERE extract(year from i.period) = :year AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        GROUP BY 1, i.description, i.item_type
        ORDER BY 1, i.item_type, i.description
        """
    )
    fun yearSummary(
        year: Int,
        userId: Long,
        accountId: Long?
    ): Flow<ItemSummary>

    @Query(
        """
        SELECT 
            date_trunc('month', i.period) as period, i.description, i.item_type, 
            sum(case when i.item_type = 'EXPENSE' THEN -i.value ELSE i.value END) as value
        FROM items i
        WHERE extract(year from i.period) = :year AND i.item_type = :itemType AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        GROUP BY 1, i.description, i.item_type
        ORDER BY 1, i.item_type, i.description
        """
    )
    fun yearSummary(
        year: Int,
        itemType: String,
        userId: Long,
        accountId: Long?
    ): Flow<ItemSummary>

    @Query(
        """
        SELECT i.*
        FROM items i
        WHERE extract(year from i.period) = :year AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
            AND (cast(:itemType as varchar) IS NULL OR i.item_type = :itemType)
        ORDER BY i.period, i.description
        """
    )
    fun listByYear(
        year: Int,
        userId: Long,
        accountId: Long?,
        itemType: String?
    ): Flow<Item>

    @Query(
        """
        SELECT
            cast(extract(year from i.period) as int) as year,
            sum(case when i.item_type = 'EXPENSE' THEN i.value ELSE 0 END) as expense,
            sum(case when i.item_type = 'INCOME' THEN i.value ELSE 0 END) as income,
            count(distinct date_trunc('month', i.period))::int as months
        FROM items i
        WHERE i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        GROUP BY 1
        ORDER BY 1
        """
    )
    fun overallSummary(
        userId: Long,
        accountId: Long?
    ): Flow<YearlySummary>

    @Query(
        """
        SELECT
            cast(extract(year from i.period) as int) as year,
            cast(extract(month from i.period) as int) as month,
            sum(case when i.item_type = 'INCOME' THEN i.value ELSE 0 END)
                - sum(case when i.item_type = 'EXPENSE' THEN i.value ELSE 0 END) as balance
        FROM items i
        WHERE i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        GROUP BY 1, 2
        ORDER BY 1, 2
        """
    )
    fun balanceHeatmap(
        userId: Long,
        accountId: Long?
    ): Flow<MonthlyBalance>

    @Query(
        """
        SELECT 
            sum(case when i.item_type = 'EXPENSE' THEN i.value ELSE 0 END) as expense,
            sum(case when i.item_type = 'INCOME' THEN i.value ELSE 0 END) as income
        FROM items i
        WHERE i.period >= :periodStart AND i.period < :periodStart + INTERVAL '1 month' AND i.user_id = :userId
            AND (cast(:accountId as bigint) IS NULL OR i.account_id = :accountId)
        """
    )
    suspend fun periodSummary(
        periodStart: LocalDateTime,
        userId: Long,
        accountId: Long?
    ): BalanceSummary

    suspend fun findDistinctDescriptionByUserIdAndDescriptionIlike(
        userId: Long,
        description: String
    ): List<String>

    @Query(
        """
        SELECT count(*)
        FROM items i
        WHERE i.user_id = :userId AND i.account_id = :accountId
            AND i.period >= :dayStart AND i.period < :dayStart + INTERVAL '1 day'
            AND i.description = :description AND i.value = :value AND i.item_type = :itemType
        """
    )
    suspend fun countByDayWindow(
        userId: Long,
        accountId: Long,
        dayStart: LocalDateTime,
        description: String,
        value: BigDecimal,
        itemType: ItemType
    ): Long

    suspend fun deleteByAccountId(accountId: Long): Long

    suspend fun update(
        @Id id: Long,
        @Version version: Int,
        description: String,
        value: BigDecimal,
        itemType: ItemType,
        categoryId: Long?
    ): Long
}