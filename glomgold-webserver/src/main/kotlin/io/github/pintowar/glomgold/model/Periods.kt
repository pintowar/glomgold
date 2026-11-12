package io.github.pintowar.glomgold.model

import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId

private val PERIOD_ZONE: ZoneId = ZoneId.systemDefault()

fun LocalDate.toPeriod(): Instant = atStartOfDay(PERIOD_ZONE).toInstant()

fun YearMonth.toPeriod(): Instant = atDay(1).toPeriod()

fun Instant.toPeriodDate(): LocalDate = atZone(PERIOD_ZONE).toLocalDate()

fun Instant.toPeriodMonth(): YearMonth = YearMonth.from(atZone(PERIOD_ZONE))