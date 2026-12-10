package io.github.pintowar.glomgold.conf

import io.micronaut.context.annotation.Factory
import io.micronaut.core.convert.TypeConverter
import jakarta.inject.Singleton
import java.time.Instant
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.*

@Factory
class TypeConverters {
    private val formatter = DateTimeFormatter.ofPattern("yyyy-MM")

    @Singleton
    fun periodDateTypeConverter(): TypeConverter<YearMonth, LocalDateTime> =
        TypeConverter<YearMonth, LocalDateTime> { obj, _, _ ->
            Optional.of(obj.atDay(1).atStartOfDay())
        }

    @Singleton
    fun datePeriodTypeConverter(): TypeConverter<LocalDateTime, YearMonth> =
        TypeConverter<LocalDateTime, YearMonth> { obj, _, _ ->
            Optional.of(YearMonth.from(obj))
        }

    /**
     * DTO summary queries expose a month-start timestamp. Micronaut maps it to an [Instant] using the
     * JVM zone, so the reverse conversion has to use the same zone to land on the same calendar month.
     */
    @Singleton
    fun instantPeriodTypeConverter(): TypeConverter<Instant, YearMonth> =
        TypeConverter<Instant, YearMonth> { obj, _, _ ->
            Optional.of(YearMonth.from(obj.atZone(ZoneId.systemDefault())))
        }

    @Singleton
    fun zoneStringTypeConverter(): TypeConverter<ZoneId, String> =
        TypeConverter<ZoneId, String> { obj, _, _ ->
            Optional.of(obj.toString())
        }

    @Singleton
    fun stringZoneTypeConverter(): TypeConverter<String, ZoneId> =
        TypeConverter<String, ZoneId> { obj, _, _ ->
            Optional.of(ZoneId.of(obj))
        }

    @Singleton
    fun periodStringTypeConverter(): TypeConverter<YearMonth, String> =
        TypeConverter<YearMonth, String> { obj, _, _ ->
            Optional.of(obj.format(formatter))
        }

    @Singleton
    fun stringPeriodTypeConverter(): TypeConverter<String, YearMonth> =
        TypeConverter<String, YearMonth> { obj, _, _ ->
            Optional.of(YearMonth.parse(obj))
        }
}