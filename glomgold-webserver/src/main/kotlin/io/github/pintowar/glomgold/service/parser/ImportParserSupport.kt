package io.github.pintowar.glomgold.service.parser

import io.github.pintowar.glomgold.dto.ImportPreviewRow
import java.math.BigDecimal
import java.time.DateTimeException
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

/**
 * A date/time parsed from an import file. [offset] is present only when the file itself
 * carries a timezone (OFX DTPOSTED suffix); [hasTime] tells whether the value includes a
 * wall-clock time.
 */
internal data class ParsedTimestamp(
    val dateTime: LocalDateTime,
    val offset: ZoneOffset? = null,
    val hasTime: Boolean = false
)

private val OFX_TZ_BRACKET = Regex("\\[([^]]+)]")

internal fun parseAmount(raw: String): BigDecimal? {
    val s = raw.trim().replace(Regex("[^0-9.,\\-]"), "")
    if (s.isBlank()) return null
    val normalized =
        when {
            s.contains(".") && s.contains(",") -> s.replace(".", "").replace(",", ".")
            s.contains(",") -> s.replace(",", ".")
            else -> s
        }
    return try {
        BigDecimal(normalized)
    } catch (e: NumberFormatException) {
        null
    }
}

/**
 * Parses a CSV date/datetime cell using the informed [pattern] plus common fallbacks.
 */
internal fun parseDateTime(
    raw: String,
    pattern: String
): ParsedTimestamp? {
    val s = raw.trim()
    if (s.isEmpty()) return null
    // Offset-aware ISO values are accepted even though plain CSV export rarely uses them.
    try {
        val odt = OffsetDateTime.parse(s, DateTimeFormatter.ISO_DATE_TIME)
        return ParsedTimestamp(odt.toLocalDateTime(), odt.offset, true)
    } catch (e: DateTimeException) {
        // fall through to the local formats
    }
    val withTime =
        listOfNotNull(
            runCatching { DateTimeFormatter.ofPattern(pattern) }.getOrNull(),
            DateTimeFormatter.ISO_LOCAL_DATE_TIME,
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"),
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss"),
            DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss")
        )
    for (fmt in withTime) {
        try {
            return ParsedTimestamp(LocalDateTime.parse(s, fmt), null, true)
        } catch (e: DateTimeException) {
            continue
        }
    }
    val dateOnly =
        listOfNotNull(
            DateTimeFormatter.ISO_LOCAL_DATE,
            runCatching { DateTimeFormatter.ofPattern(pattern) }.getOrNull(),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("yyyyMMdd"),
            DateTimeFormatter.ofPattern("MM/dd/yyyy")
        )
    for (fmt in dateOnly) {
        try {
            return ParsedTimestamp(LocalDate.parse(s, fmt).atStartOfDay(), null, false)
        } catch (e: DateTimeException) {
            continue
        }
    }
    return null
}

/**
 * Parses an OFX DTPOSTED value: `YYYYMMDD[HHMMSS[.sss]][[+/-]h[:mm][:TZNAME]]`.
 */
internal fun parseOfxDateTime(raw: String): ParsedTimestamp? {
    val s = raw.trim()
    if (s.isEmpty()) return null
    val offset =
        OFX_TZ_BRACKET
            .find(s)
            ?.groupValues
            ?.get(1)
            ?.let(::parseOfxZoneOffset)
    val core = s.substringBefore('[').trim()
    val digits = core.takeWhile { it.isDigit() }
    return when {
        digits.length >= 14 -> {
            ParsedTimestamp(
                LocalDateTime.of(
                    digits.substring(0, 4).toInt(),
                    digits.substring(4, 6).toInt(),
                    digits.substring(6, 8).toInt(),
                    digits.substring(8, 10).toInt(),
                    digits.substring(10, 12).toInt(),
                    digits.substring(12, 14).toInt()
                ),
                offset,
                true
            )
        }

        digits.length >= 8 -> {
            ParsedTimestamp(
                LocalDate
                    .of(
                        digits.substring(0, 4).toInt(),
                        digits.substring(4, 6).toInt(),
                        digits.substring(6, 8).toInt()
                    ).atStartOfDay(),
                offset,
                false
            )
        }

        else -> {
            null
        }
    }
}

private fun parseOfxZoneOffset(raw: String): ZoneOffset? {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return null
    val sign = if (trimmed.startsWith("-")) -1 else 1
    val body = trimmed.removePrefix("+").removePrefix("-")
    // OFX writes the offset as `[+/-]HH[.MM]` or `[+/-]HH:MM`, optionally followed by a timezone name.
    val head = body.substringBefore(':')
    val tail = body.substringAfter(':', missingDelimiterValue = "")
    val hourPart = head.substringBefore('.')
    val dotMinutes = head.substringAfter('.', missingDelimiterValue = "")
    val hours = hourPart.toIntOrNull() ?: return null
    val minutes =
        when {
            // Digits after the dot are minutes, not a decimal fraction (e.g. +5.30 = +05:30).
            dotMinutes.isNotEmpty() -> dotMinutes.toIntOrNull() ?: return null

            tail.isNotEmpty() && tail.all { it.isDigit() } -> tail.toIntOrNull() ?: return null

            else -> 0
        }
    if (minutes !in 0..59) return null
    return runCatching { ZoneOffset.ofHoursMinutes(sign * hours, sign * minutes) }.getOrNull()
}

/**
 * Converts the parsed file moment to the owner user's timezone and returns the wall-clock
 * date/time to persist. When the file has no time, the value is a calendar date and any
 * embedded offset is ignored.
 */
internal fun resolveImportedDateTime(
    parsed: ParsedTimestamp,
    userZone: ZoneId
): LocalDateTime {
    if (!parsed.hasTime) return parsed.dateTime
    val fileZone = parsed.offset ?: userZone
    return parsed.dateTime
        .atZone(fileZone)
        .withZoneSameInstant(userZone)
        .toLocalDateTime()
}

internal fun groupPeriods(rows: List<ImportPreviewRow>): Map<String, Int> =
    rows
        .filter { it.valid && it.period != null }
        .groupingBy { it.period.toString() }
        .eachCount()