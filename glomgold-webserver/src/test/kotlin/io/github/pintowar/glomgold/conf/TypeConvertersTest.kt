package io.github.pintowar.glomgold.conf

import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneId

class TypeConvertersTest :
    StringSpec({

        val conversor = TypeConverters()

        "periodDateTypeConverter" {
            val converter = conversor.periodDateTypeConverter()

            listOf(
                Triple(2022, 2, LocalDateTime.parse("2022-02-01T00:00:00.000")),
                Triple(2020, 5, LocalDateTime.parse("2020-05-01T00:00:00.000")),
                Triple(2021, 1, LocalDateTime.parse("2021-01-01T00:00:00.000"))
            ).forEach { (year, month, expected) ->
                val res = converter.convert(YearMonth.of(year, month), LocalDateTime::class.java).get()
                res shouldBe expected
            }
        }

        "datePeriodTypeConverter" {
            val converter = conversor.datePeriodTypeConverter()

            listOf(
                Triple(LocalDateTime.parse("2022-02-01T00:00:00.000"), 2022, 2),
                Triple(LocalDateTime.parse("2020-05-01T00:00:00.000"), 2020, 5),
                Triple(LocalDateTime.parse("2021-01-01T00:00:00.000"), 2021, 1)
            ).forEach { (dateTime, year, month) ->
                val res = converter.convert(dateTime, YearMonth::class.java).get()
                res shouldBe YearMonth.of(year, month)
            }
        }

        "instantPeriodTypeConverter" {
            val converter = conversor.instantPeriodTypeConverter()
            val instant =
                LocalDateTime
                    .parse("2022-02-01T00:00:00.000")
                    .atZone(ZoneId.systemDefault())
                    .toInstant()

            converter.convert(instant, YearMonth::class.java).get() shouldBe YearMonth.of(2022, 2)
        }

        "periodStringTypeConverter" {
            val converter = conversor.periodStringTypeConverter()

            listOf(
                Triple(2022, 2, "2022-02"),
                Triple(2020, 5, "2020-05"),
                Triple(2021, 1, "2021-01")
            ).forEach { (year, month, expected) ->
                val res = converter.convert(YearMonth.of(year, month), String::class.java).get()
                res shouldBe expected
            }
        }

        "stringPeriodTypeConverter" {
            val converter = conversor.stringPeriodTypeConverter()

            listOf(
                Triple("2022-02", 2022, 2),
                Triple("2020-05", 2020, 5),
                Triple("2021-01", 2021, 1)
            ).forEach { (expected, year, month) ->
                val res = converter.convert(expected, YearMonth::class.java).get()
                res shouldBe YearMonth.of(year, month)
            }
        }
    })