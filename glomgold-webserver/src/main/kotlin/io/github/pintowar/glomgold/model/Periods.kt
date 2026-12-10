package io.github.pintowar.glomgold.model

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth

fun LocalDate.toPeriod(): LocalDateTime = atStartOfDay()

fun YearMonth.toPeriod(): LocalDateTime = atDay(1).toPeriod()

fun LocalDateTime.toPeriodDate(): LocalDate = toLocalDate()

fun LocalDateTime.toPeriodMonth(): YearMonth = YearMonth.from(this)