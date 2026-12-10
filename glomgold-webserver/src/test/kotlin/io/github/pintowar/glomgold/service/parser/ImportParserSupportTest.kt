package io.github.pintowar.glomgold.service.parser

import io.github.pintowar.glomgold.dto.ImportPreviewRow
import io.kotest.core.spec.style.StringSpec
import io.kotest.matchers.shouldBe
import java.math.BigDecimal
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZoneOffset

class ImportParserSupportTest :
    StringSpec({

        "parseAmount handles plain, signed, brazilian and currency values" {
            parseAmount("150.50") shouldBe BigDecimal("150.50")
            parseAmount("-42.50") shouldBe BigDecimal("-42.50")
            parseAmount("1.234,56") shouldBe BigDecimal("1234.56")
            parseAmount("123,45") shouldBe BigDecimal("123.45")
            parseAmount("R$ 1.234,56") shouldBe BigDecimal("1234.56")
            parseAmount("  8000  ") shouldBe BigDecimal("8000")
        }

        "parseAmount returns null for blank or invalid input" {
            parseAmount("") shouldBe null
            parseAmount("   ") shouldBe null
            parseAmount("abc") shouldBe null
            parseAmount("--") shouldBe null
        }

        "parseDateTime handles custom pattern, iso and common fallbacks" {
            parseDateTime("2026-09-05", "yyyy-MM-dd")!!.dateTime shouldBe LocalDateTime.of(2026, 9, 5, 0, 0)
            parseDateTime("05/09/2026", "yyyy-MM-dd")!!.dateTime shouldBe LocalDateTime.of(2026, 9, 5, 0, 0)
            parseDateTime("20260905", "yyyy-MM-dd")!!.dateTime shouldBe LocalDateTime.of(2026, 9, 5, 0, 0)
            // dd/MM/yyyy wins over MM/dd/yyyy for ambiguous dates
            parseDateTime("09/05/2026", "yyyy-MM-dd")!!.dateTime shouldBe LocalDateTime.of(2026, 5, 9, 0, 0)
            // MM/dd/yyyy fallback for dates invalid as dd/MM/yyyy
            parseDateTime("12/31/2026", "yyyy-MM-dd")!!.dateTime shouldBe LocalDateTime.of(2026, 12, 31, 0, 0)
            parseDateTime("05/09/2026", "dd/MM/yyyy")!!.dateTime shouldBe LocalDateTime.of(2026, 9, 5, 0, 0)
        }

        "custom pattern wins over ISO-shaped dates" {
            val parsed = parseDateTime("2026-09-05", "yyyy-dd-MM")!!
            parsed.dateTime shouldBe LocalDateTime.of(2026, 5, 9, 0, 0)
        }

        "parseDateTime marks date-only values without time" {
            parseDateTime("2026-09-05", "yyyy-MM-dd")!!.hasTime shouldBe false
            parseDateTime("2026-09-05 13:45:00", "yyyy-MM-dd")!!.hasTime shouldBe true
        }

        "parseDateTime handles OFX datetimes and rejects invalid input" {
            parseDateTime("20260930120000", "yyyyMMdd")!!.dateTime shouldBe
                LocalDateTime.of(2026, 9, 30, 12, 0)
            parseDateTime("", "yyyy-MM-dd") shouldBe null
            parseDateTime("   ", "yyyy-MM-dd") shouldBe null
            parseDateTime("not-a-date", "yyyy-MM-dd") shouldBe null
        }

        "groupPeriods counts only valid rows with a period" {
            val rows =
                listOf(
                    ImportPreviewRow(description = "a", valid = true, period = YearMonth.of(2026, 9)),
                    ImportPreviewRow(description = "b", valid = true, period = YearMonth.of(2026, 9)),
                    ImportPreviewRow(description = "c", valid = true, period = YearMonth.of(2026, 10)),
                    ImportPreviewRow(description = "d", valid = false, period = YearMonth.of(2026, 10)),
                    ImportPreviewRow(description = "e", valid = true, period = null),
                    ImportPreviewRow(error = "boom")
                )

            groupPeriods(rows) shouldBe mapOf("2026-09" to 2, "2026-10" to 1)
            groupPeriods(emptyList()) shouldBe emptyMap()
        }

        "parses ofx offsets in all supported shapes" {
            parseOfxDateTime("20260910120000[-3:BRT]")!!.offset shouldBe ZoneOffset.ofHours(-3)
            parseOfxDateTime("20260910120000[-03:00]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(-3, 0)
            parseOfxDateTime("20260910120000[+5.30:IST]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(5, 30)
            parseOfxDateTime("20260910120000[+5:30:IST]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(5, 30)
            parseOfxDateTime("20260910120000[-3.30:NST]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(-3, -30)
            parseOfxDateTime("20260910120000[-3:30:NST]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(-3, -30)
            parseOfxDateTime("20260910120000[-3.00:BRT]")!!.offset shouldBe ZoneOffset.ofHoursMinutes(-3, 0)
            parseOfxDateTime("20260910120000[0:GMT]")!!.offset shouldBe ZoneOffset.UTC
            parseOfxDateTime("20260910120000")!!.offset shouldBe null
        }

        "marks ofx date-only values without time" {
            parseOfxDateTime("20260910")!!.hasTime shouldBe false
            parseOfxDateTime("20260910120000")!!.hasTime shouldBe true
        }

        "rejects impossible ofx calendar dates without failing the file" {
            parseOfxDateTime("20260230") shouldBe null
            parseOfxDateTime("20260910250000") shouldBe null
        }

        "resolves same-offset values without changing the wall clock" {
            val parsed = parseOfxDateTime("20260910120000[-3:BRT]")!!
            resolveImportedDateTime(parsed, ZoneId.of("America/Sao_Paulo")) shouldBe
                LocalDateTime.of(2026, 9, 10, 12, 0)
        }

        "converts mismatched offsets to the user zone" {
            val parsed = parseOfxDateTime("20260910120000[-3:BRT]")!!
            resolveImportedDateTime(parsed, ZoneId.of("Europe/Lisbon")) shouldBe
                LocalDateTime.of(2026, 9, 10, 16, 0)
        }

        "moves back across the month when the file zone is ahead of the user zone" {
            val parsed = parseOfxDateTime("20260901003000[+14:KIRITIMATI]")!!
            resolveImportedDateTime(parsed, ZoneId.of("America/Sao_Paulo")) shouldBe
                LocalDateTime.of(2026, 8, 31, 7, 30)
        }

        "ignores the offset for date-only values" {
            val parsed = parseOfxDateTime("20260910[+14:KIRITIMATI]")!!
            resolveImportedDateTime(parsed, ZoneId.of("America/Sao_Paulo")) shouldBe
                LocalDateTime.of(2026, 9, 10, 0, 0)
        }

        "falls back to the user zone when the file has no offset" {
            val parsed = parseOfxDateTime("20260910120000")!!
            resolveImportedDateTime(parsed, ZoneId.of("Asia/Tokyo")) shouldBe
                LocalDateTime.of(2026, 9, 10, 12, 0)
        }
    })