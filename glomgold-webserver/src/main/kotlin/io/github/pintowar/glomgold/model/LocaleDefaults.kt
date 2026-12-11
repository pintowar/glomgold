package io.github.pintowar.glomgold.model

import java.util.Currency
import java.util.Locale

/**
 * Default locale for the app. The system default may be regionless (e.g. `en`),
 * which cannot be resolved to a currency, so fall back to `US`.
 */
fun defaultLocale(): Locale {
    val locale = Locale.getDefault()
    return if (locale.country.isEmpty()) Locale.US else locale
}

/**
 * Resolves the currency for a locale. A regionless locale (e.g. `en`) has no
 * currency, so it is mapped to `US`.
 */
fun currencyFor(locale: Locale): Currency =
    Currency.getInstance(if (locale.country.isEmpty()) Locale.US else locale)
