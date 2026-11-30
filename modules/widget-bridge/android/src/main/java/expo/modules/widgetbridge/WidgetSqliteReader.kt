package expo.modules.widgetbridge

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import java.io.File

data class WidgetAccountBalance(
  val id: Long,
  val name: String,
  val currency: String,
  val balanceMinor: Long,
)

data class WidgetAccountOption(
  val id: Long,
  val name: String,
  val currency: String,
  val balanceMinor: Long,
)

// Everything the single-account card needs, mirroring one row of the app's
// Accounts screen (app/(tabs)/accounts/index.tsx).
//
// `baseEquivalentMinor` is null whenever there is nothing useful to show —
// either the account is already in the base currency, or no cached rate
// exists for the pair. A widget can't sensibly hit the network, so a cache
// miss omits the "≈" line rather than inventing a number.
data class WidgetAccountDetail(
  val id: Long,
  val name: String,
  val type: String,
  val colorHex: String,
  val currency: String,
  val balanceMinor: Long,
  val incomeMinor: Long,
  val expenseMinor: Long,
  val transferInMinor: Long,
  val transferOutMinor: Long,
  val baseCurrency: String,
  val baseEquivalentMinor: Long?,
) {
  /** Net transfers, the figure the app's account card shows. */
  val netTransferMinor: Long get() = transferInMinor - transferOutMinor
}

data class WidgetConfig(val accountIds: List<Long>, val opacityPct: Int)

private fun dbFile(context: Context): File = File(context.filesDir, "SQLite/spending-tracker.db")

private fun openReadOnlyDb(context: Context): SQLiteDatabase? {
  val file = dbFile(context)
  if (!file.exists()) return null
  return SQLiteDatabase.openDatabase(file.path, null, SQLiteDatabase.OPEN_READONLY)
}

// PRAGMA statements return a result row, so Android's execSQL() rejects
// them ("Queries can be performed using SQLiteDatabase query or rawQuery
// methods only") — rawQuery is required even though we discard the result.
private fun openReadWriteDb(context: Context): SQLiteDatabase =
  SQLiteDatabase.openDatabase(dbFile(context).path, null, SQLiteDatabase.OPEN_READWRITE).apply {
    rawQuery("PRAGMA busy_timeout = 3000;", null).close()
  }

// Mirrors services/balance.ts's getAccountBalanceMinor, bounded to the
// exclusive end of the *current calendar month* — the same asOfDate the
// Account Detail screen passes as `range.end` for its "Balance available"
// figure. This deliberately INCLUDES already-recorded transactions dated
// later this month (including materialized future-dated recurring ones),
// so the widget agrees with "Balance available" instead of quietly
// dropping the rest of the month's known activity like a plain "now" cutoff
// would.
private fun getAccountBalanceMinor(db: SQLiteDatabase, accountId: Long, cutoffEpochSeconds: Long): Long {
  val outgoing = db.rawQuery(
    """
    SELECT COALESCE(SUM(CASE
      WHEN type = 'income' THEN amount_minor
      WHEN type = 'expense' THEN -amount_minor
      WHEN type = 'transfer' THEN -amount_minor
      ELSE 0 END), 0)
    FROM transactions
    WHERE account_id = ? AND date < ?
    """.trimIndent(),
    arrayOf(accountId.toString(), cutoffEpochSeconds.toString()),
  ).use { cursor -> if (cursor.moveToFirst()) cursor.getLong(0) else 0L }

  val incoming = db.rawQuery(
    """
    SELECT COALESCE(SUM(amount_minor), 0)
    FROM transactions
    WHERE type = 'transfer' AND to_account_id = ? AND date < ?
    """.trimIndent(),
    arrayOf(accountId.toString(), cutoffEpochSeconds.toString()),
  ).use { cursor -> if (cursor.moveToFirst()) cursor.getLong(0) else 0L }

  return outgoing + incoming
}

// Local-calendar first-moment-of-next-month, as an exclusive upper bound —
// the native-side equivalent of services/period.ts's
// `monthRange(currentMonthPeriod()).end`. Day-of-month is reset to 1
// *before* adding a month so e.g. Jan 31 doesn't overflow into March.
private fun startOfNextMonthEpochSeconds(): Long {
  val cal = java.util.Calendar.getInstance()
  cal.set(java.util.Calendar.DAY_OF_MONTH, 1)
  cal.add(java.util.Calendar.MONTH, 1)
  cal.set(java.util.Calendar.HOUR_OF_DAY, 0)
  cal.set(java.util.Calendar.MINUTE, 0)
  cal.set(java.util.Calendar.SECOND, 0)
  cal.set(java.util.Calendar.MILLISECOND, 0)
  return cal.timeInMillis / 1000
}

// Inclusive lower bound of the current calendar month — the native
// equivalent of services/period.ts's `monthRange(currentMonthPeriod()).start`,
// pairing with startOfNextMonthEpochSeconds() above to give the same
// half-open [start, end) range the app's month figures use.
private fun startOfCurrentMonthEpochSeconds(): Long {
  val cal = java.util.Calendar.getInstance()
  cal.set(java.util.Calendar.DAY_OF_MONTH, 1)
  cal.set(java.util.Calendar.HOUR_OF_DAY, 0)
  cal.set(java.util.Calendar.MINUTE, 0)
  cal.set(java.util.Calendar.SECOND, 0)
  cal.set(java.util.Calendar.MILLISECOND, 0)
  return cal.timeInMillis / 1000
}

// This month's income / expense / transfers for one account, mirroring the
// per-account loop in app/(tabs)/accounts/index.tsx — NOT
// services/balance.ts's getPeriodTotals, which deliberately excludes
// transfers entirely and so can't produce the card's third column.
//
// Transfers are attributed from the transaction's own perspective, exactly
// as that loop does: the row's own account is the "out" side, its
// to_account_id the "in" side.
private data class MonthFlows(
  val incomeMinor: Long,
  val expenseMinor: Long,
  val transferInMinor: Long,
  val transferOutMinor: Long,
)

private fun getMonthFlows(db: SQLiteDatabase, accountId: Long): MonthFlows {
  val start = startOfCurrentMonthEpochSeconds().toString()
  val end = startOfNextMonthEpochSeconds().toString()
  val id = accountId.toString()

  val own = db.rawQuery(
    """
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income'   THEN amount_minor ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN type = 'expense'  THEN amount_minor ELSE 0 END), 0),
      COALESCE(SUM(CASE WHEN type = 'transfer' THEN amount_minor ELSE 0 END), 0)
    FROM transactions
    WHERE account_id = ? AND date >= ? AND date < ?
    """.trimIndent(),
    arrayOf(id, start, end),
  ).use { cursor ->
    if (cursor.moveToFirst()) {
      Triple(cursor.getLong(0), cursor.getLong(1), cursor.getLong(2))
    } else {
      Triple(0L, 0L, 0L)
    }
  }

  val transferIn = db.rawQuery(
    """
    SELECT COALESCE(SUM(amount_minor), 0)
    FROM transactions
    WHERE type = 'transfer' AND to_account_id = ? AND date >= ? AND date < ?
    """.trimIndent(),
    arrayOf(id, start, end),
  ).use { cursor -> if (cursor.moveToFirst()) cursor.getLong(0) else 0L }

  return MonthFlows(own.first, own.second, transferIn, own.third)
}

private fun getBaseCurrency(db: SQLiteDatabase): String =
  db.rawQuery("SELECT base_currency FROM settings LIMIT 1", null).use { cursor ->
    if (cursor.moveToFirst()) cursor.getString(0) ?: "INR" else "INR"
  }

// Cache-only conversion into the app's base currency.
//
// Note exchange_rate_cache's columns read backwards from their names:
// services/currency.ts stores rows with base_currency = the FOREIGN
// currency, target_currency = the app's base, and rate meaning
// "1 foreign = rate base". Newest row wins; a miss returns null and the
// caller omits the "≈" line, because a widget has no business making a
// network call and a stale-guess figure is worse than none.
private fun getBaseEquivalentMinor(
  db: SQLiteDatabase,
  amountMinor: Long,
  currency: String,
  baseCurrency: String,
): Long? {
  if (currency.equals(baseCurrency, ignoreCase = true)) return null
  val rate = db.rawQuery(
    """
    SELECT rate FROM exchange_rate_cache
    WHERE base_currency = ? AND target_currency = ?
    ORDER BY fetched_at DESC LIMIT 1
    """.trimIndent(),
    arrayOf(currency, baseCurrency),
  ).use { cursor -> if (cursor.moveToFirst()) cursor.getDouble(0) else null } ?: return null

  // Round-trips through major units the same way hooks/useBaseCurrencyEquivalent
  // does, so a zero-decimal currency scales correctly in both directions.
  val major = amountMinor / Math.pow(10.0, minorUnitsFor(currency).toDouble())
  val baseMajor = major * rate
  return Math.round(baseMajor * Math.pow(10.0, minorUnitsFor(baseCurrency).toDouble()))
}

// The full card for one account. Returns null when the database can't be
// read or the account no longer exists — the caller distinguishes that from
// "no accounts configured", same reasoning as getAccountsForWidget below.
fun getAccountDetailForWidget(context: Context, accountId: Long): WidgetAccountDetail? {
  val db = openReadOnlyDb(context) ?: return null
  try {
    val row = db.rawQuery(
      "SELECT id, name, type, color, currency FROM accounts WHERE id = ?",
      arrayOf(accountId.toString()),
    ).use { cursor ->
      if (!cursor.moveToFirst()) return null
      listOf(
        cursor.getLong(0).toString(),
        cursor.getString(1),
        cursor.getString(2),
        cursor.getString(3),
        cursor.getString(4),
      )
    }

    val currency = row[4]
    val balance = getAccountBalanceMinor(db, accountId, startOfNextMonthEpochSeconds())
    val flows = getMonthFlows(db, accountId)
    val baseCurrency = getBaseCurrency(db)

    return WidgetAccountDetail(
      id = accountId,
      name = row[1],
      type = row[2],
      colorHex = row[3],
      currency = currency,
      balanceMinor = balance,
      incomeMinor = flows.incomeMinor,
      expenseMinor = flows.expenseMinor,
      transferInMinor = flows.transferInMinor,
      transferOutMinor = flows.transferOutMinor,
      baseCurrency = baseCurrency,
      baseEquivalentMinor = getBaseEquivalentMinor(db, balance, currency, baseCurrency),
    )
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load account detail for id=$accountId", error)
    return null
  } finally {
    db.close()
  }
}

// Preserves the order accountIds was given in (the user's picked order
// from configuration), not whatever order the DB returns — and silently
// drops any id whose account was since deleted, so deleting a shown
// account degrades to one fewer row instead of crashing the widget.
//
// Returns null when the database itself can't be read (not yet created on
// a fresh install, or an open/query failure). That is deliberately NOT the
// same value as an empty list: the caller must be able to tell "we could
// not load balances" apart from "this widget legitimately has no accounts
// to show", because rendering the former as the latter is how a transient
// read failure turns into a widget that looks permanently empty.
fun getAccountsForWidget(context: Context, accountIds: List<Long>): List<WidgetAccountBalance>? {
  if (accountIds.isEmpty()) return emptyList()
  val db = openReadOnlyDb(context) ?: return null
  try {
    val cutoffEpochSeconds = startOfNextMonthEpochSeconds()
    val placeholders = accountIds.joinToString(",") { "?" }
    val args = accountIds.map { it.toString() }.toTypedArray()
    val byId = mutableMapOf<Long, Pair<String, String>>()
    db.rawQuery("SELECT id, name, currency FROM accounts WHERE id IN ($placeholders)", args).use { cursor ->
      while (cursor.moveToNext()) {
        byId[cursor.getLong(0)] = cursor.getString(1) to cursor.getString(2)
      }
    }
    return accountIds.mapNotNull { id ->
      val (name, currency) = byId[id] ?: return@mapNotNull null
      WidgetAccountBalance(id, name, currency, getAccountBalanceMinor(db, id, cutoffEpochSeconds))
    }
  } finally {
    db.close()
  }
}

fun getAllAccountsForConfig(context: Context): List<WidgetAccountOption> {
  val db = openReadOnlyDb(context) ?: return emptyList()
  try {
    val cutoffEpochSeconds = startOfNextMonthEpochSeconds()
    val result = mutableListOf<WidgetAccountOption>()
    db.rawQuery("SELECT id, name, currency FROM accounts ORDER BY sort_order ASC, id ASC", null).use { cursor ->
      while (cursor.moveToNext()) {
        val id = cursor.getLong(0)
        val name = cursor.getString(1)
        val currency = cursor.getString(2)
        result.add(WidgetAccountOption(id, name, currency, getAccountBalanceMinor(db, id, cutoffEpochSeconds)))
      }
    }
    return result
  } finally {
    db.close()
  }
}

// account_ids_json is always a flat JSON array of numbers written by
// saveWidgetConfig below, so a hand-rolled parser avoids pulling in a
// JSON library for one shape.
private fun parseIdsJson(json: String): List<Long> {
  val trimmed = json.trim().removePrefix("[").removeSuffix("]")
  if (trimmed.isBlank()) return emptyList()
  return trimmed.split(",").mapNotNull { it.trim().toLongOrNull() }
}

// Read-only, and only used to migrate installs configured before widget
// configuration moved into Glance's per-widget state store — see
// WidgetConfigStore.kt for why it moved. Nothing writes this table any
// more; WidgetConfigStore is the single source of truth for selections.
//
// Returns null for both "no database" and "no row", which the caller
// treats as "nothing to migrate". Neither case can be confused with a
// real selection, because a real selection always carries configured=true
// in Glance state.
fun getLegacyWidgetConfig(context: Context, appWidgetId: Int): WidgetConfig? {
  val db = openReadOnlyDb(context) ?: return null
  try {
    db.rawQuery(
      "SELECT account_ids_json, opacity_pct FROM widget_account_selections WHERE widget_id = ?",
      arrayOf(appWidgetId.toString()),
    ).use { cursor ->
      if (!cursor.moveToFirst()) return null
      return WidgetConfig(parseIdsJson(cursor.getString(0)), cursor.getInt(1))
    }
  } catch (error: Exception) {
    // A legacy table that no longer exists (or any other read failure) just
    // means there is nothing to migrate — never fail widget rendering here.
    return null
  } finally {
    db.close()
  }
}

// Removes the pre-migration row for a deleted widget. Glance deletes its
// own per-widget state store automatically on delete, so this only cleans
// up the legacy table. Best-effort: a widget being removed must never
// surface an error, and there may be no row (or no table) to delete.
fun deleteLegacyWidgetConfig(context: Context, appWidgetId: Int) {
  try {
    val db = openReadWriteDb(context)
    try {
      db.execSQL("DELETE FROM widget_account_selections WHERE widget_id = ?", arrayOf(appWidgetId))
    } finally {
      db.close()
    }
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not clean up legacy widget config for id=$appWidgetId", error)
  }
}

private val ZERO_DECIMAL_CURRENCIES = setOf("JPY", "KRW", "VND")

private fun minorUnitsFor(currency: String): Int = if (ZERO_DECIMAL_CURRENCIES.contains(currency.uppercase())) 0 else 2

private val CURRENCY_SYMBOLS = mapOf(
  "INR" to "₹", "USD" to "$", "EUR" to "€", "GBP" to "£", "AED" to "AED ", "JPY" to "¥",
)

private fun currencySymbol(currency: String): String = CURRENCY_SYMBOLS[currency.uppercase()] ?: "${currency.uppercase()} "

// Mirrors services/format.ts's formatMoney — Indian digit grouping
// (₹1,53,168.00) via the en-IN ICU locale.
fun formatMoney(amountMinor: Long, currency: String): String {
  val decimals = minorUnitsFor(currency)
  val major = amountMinor / Math.pow(10.0, decimals.toDouble())
  val nf = java.text.NumberFormat.getNumberInstance(java.util.Locale("en", "IN"))
  nf.minimumFractionDigits = decimals
  nf.maximumFractionDigits = decimals
  val formatted = nf.format(kotlin.math.abs(major))
  val sign = if (major < 0) "-" else ""
  return "$sign${currencySymbol(currency)}$formatted"
}

// For 1-column widgets (owner's choice 2026-11-30): whole units, big amounts
// shortened — ₹12,767 · ₹1.3L · ₹2.1Cr; other currencies $950 · $1.2K · $3.4M.
// ponytail: ₹99,96,000 reads "₹100L" (rounds within the lakh tier); fine at
// this size, promote to Cr after rounding if it ever matters.
fun formatMoneyCompact(amountMinor: Long, currency: String): String {
  val whole = Math.round(kotlin.math.abs(amountMinor) / Math.pow(10.0, minorUnitsFor(currency).toDouble())).toDouble()
  val prefix = (if (amountMinor < 0) "-" else "") + currencySymbol(currency)
  val tiers = if (currency.uppercase() == "INR") listOf(1e7 to "Cr", 1e5 to "L") else listOf(1e9 to "B", 1e6 to "M", 1e3 to "K")
  for ((size, suffix) in tiers) {
    if (whole >= size) {
      val v = Math.round(whole / size * 10) / 10.0
      return prefix + (if (v % 1.0 == 0.0) v.toLong().toString() else v.toString()) + suffix
    }
  }
  val nf = java.text.NumberFormat.getNumberInstance(java.util.Locale("en", "IN"))
  nf.maximumFractionDigits = 0
  return prefix + nf.format(whole)
}

// ---- Safe to Spend widget ----

data class SafeToSpendRow(
  val id: Long,
  val name: String,
  val colorHex: String,
  val currency: String,
  val perDayMinor: Long,
)

data class SafeToSpendData(
  val rows: List<SafeToSpendRow>,
  val baseCurrency: String,
  val totalBaseMinor: Long,
  val daysRemaining: Int,
  // At least one foreign account had no cached rate, so it's left out of the
  // total (never guessed) — the widget says so.
  val hasUnconverted: Boolean,
)

private fun daysRemainingInMonth(): Int {
  val cal = java.util.Calendar.getInstance()
  return cal.getActualMaximum(java.util.Calendar.DAY_OF_MONTH) - cal.get(java.util.Calendar.DAY_OF_MONTH) + 1
}

// Mirrors services/safeToSpend.ts and the Dashboard's Safe to Spend card:
// counted accounts (own toggle, else savings/wallet by default), each one's
// Left to spend — balance, or available credit for a card — over the days
// left in the month including today, floored at zero.
//
// Null when the DB can't be read, including the window right after an app
// update where the widget refreshes before the app has run the migration
// that adds safe_to_spend_enabled.
fun getSafeToSpendForWidget(context: Context): SafeToSpendData? {
  val db = openReadOnlyDb(context) ?: return null
  try {
    val cutoff = startOfNextMonthEpochSeconds()
    val days = daysRemainingInMonth()
    val baseCurrency = getBaseCurrency(db)
    val rows = mutableListOf<SafeToSpendRow>()
    var total = 0L
    var unconverted = false
    db.rawQuery(
      """
      SELECT id, name, type, color, currency, credit_limit_minor, safe_to_spend_enabled
      FROM accounts ORDER BY sort_order ASC, id ASC
      """.trimIndent(),
      null,
    ).use { c ->
      while (c.moveToNext()) {
        val type = c.getString(2)
        val counts = if (c.isNull(6)) type == "savings" || type == "wallet" else c.getInt(6) != 0
        if (!counts) continue
        val id = c.getLong(0)
        val currency = c.getString(4)
        val balance = getAccountBalanceMinor(db, id, cutoff)
        val left = if (type == "credit_card" && !c.isNull(5)) c.getLong(5) - maxOf(0L, -balance) else balance
        val perDay = if (left > 0) Math.round(left.toDouble() / days) else 0L
        rows += SafeToSpendRow(id, c.getString(1), c.getString(3), currency, perDay)
        if (currency.equals(baseCurrency, ignoreCase = true)) {
          total += perDay
        } else {
          val converted = getBaseEquivalentMinor(db, perDay, currency, baseCurrency)
          if (converted == null) unconverted = true else total += converted
        }
      }
    }
    return SafeToSpendData(rows, baseCurrency, total, days, unconverted)
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load safe to spend", error)
    return null
  } finally {
    db.close()
  }
}

// One tickable account on a widget's Customise screen.
data class AccountTickOption(val id: Long, val name: String, val type: String, val counts: Boolean)

// Every account with its resolved "counts toward Safe to Spend" state, for
// the widget's Customise screen. Same rule as getSafeToSpendForWidget.
fun getSafeToSpendOptions(context: Context): List<AccountTickOption> {
  val db = openReadOnlyDb(context) ?: return emptyList()
  try {
    val result = mutableListOf<AccountTickOption>()
    db.rawQuery(
      "SELECT id, name, type, safe_to_spend_enabled FROM accounts ORDER BY sort_order ASC, id ASC",
      null,
    ).use { c ->
      while (c.moveToNext()) {
        val type = c.getString(2)
        val counts = if (c.isNull(3)) type == "savings" || type == "wallet" else c.getInt(3) != 0
        result += AccountTickOption(c.getLong(0), c.getString(1), type, counts)
      }
    }
    return result
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load safe-to-spend options", error)
    return emptyList()
  } finally {
    db.close()
  }
}

// Writes the app's own per-account setting (accounts.safe_to_spend_enabled),
// so the widget's Customise screen and the app's account switch are one
// setting, not two. Only accounts whose state actually changed are written,
// as explicit booleans — the same thing flipping the switch in the app does.
fun setSafeToSpendFlags(context: Context, changes: Map<Long, Boolean>) {
  if (changes.isEmpty()) return
  val db = openReadWriteDb(context)
  try {
    db.beginTransaction()
    try {
      changes.forEach { (id, counts) ->
        db.execSQL(
          "UPDATE accounts SET safe_to_spend_enabled = ? WHERE id = ?",
          arrayOf<Any>(if (counts) 1 else 0, id),
        )
      }
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  } finally {
    db.close()
  }
}

// ---- Spendable balance and Credit cards widgets (spec.md §5.28) ----
// Mirror services/dashboardTotals.ts: month-end balances (the same cutoff as
// every other widget and the account screens), per-account figures in the
// account's currency, totals in base with cache-only conversion. A foreign
// account with no cached rate adds nothing to a total and is flagged.

data class TotalsRow(
  val id: Long,
  val name: String,
  val colorHex: String,
  val currency: String,
  // Spendable: the balance. Credit cards: the amount owed (0 when in credit).
  val amountMinor: Long,
  val limitMinor: Long?,
)

data class SpendableData(
  val rows: List<TotalsRow>,
  val baseCurrency: String,
  val totalBaseMinor: Long,
  val hasUnconverted: Boolean,
)

data class CreditCardsData(
  val rows: List<TotalsRow>,
  val baseCurrency: String,
  val owedBaseMinor: Long,
  val limitBaseMinor: Long,
  val availableBaseMinor: Long,
  // Owed on cards with a limit over those limits; null with no limits.
  val usagePercent: Int?,
  val hasUnconverted: Boolean,
)

private val SPENDABLE_TYPES = setOf("savings", "wallet", "deposit", "investment")

private fun countsAsSpendable(type: String, flag: Int?): Boolean =
  type in SPENDABLE_TYPES && (flag?.let { it != 0 } ?: (type == "savings" || type == "wallet"))

// Same currency passes through; otherwise the cached rate, or null.
private fun toBaseMinor(db: SQLiteDatabase, amountMinor: Long, currency: String, baseCurrency: String): Long? =
  if (currency.equals(baseCurrency, ignoreCase = true)) amountMinor
  else getBaseEquivalentMinor(db, amountMinor, currency, baseCurrency)

// Null when the DB can't be read, including the window right after an app
// update where the widget refreshes before the app has run migration 0022
// (spendable_enabled).
fun getSpendableForWidget(context: Context): SpendableData? {
  val db = openReadOnlyDb(context) ?: return null
  try {
    val cutoff = startOfNextMonthEpochSeconds()
    val baseCurrency = getBaseCurrency(db)
    val rows = mutableListOf<TotalsRow>()
    var total = 0L
    var unconverted = false
    db.rawQuery(
      "SELECT id, name, type, color, currency, spendable_enabled FROM accounts ORDER BY sort_order ASC, id ASC",
      null,
    ).use { c ->
      while (c.moveToNext()) {
        if (!countsAsSpendable(c.getString(2), if (c.isNull(5)) null else c.getInt(5))) continue
        val id = c.getLong(0)
        val currency = c.getString(4)
        val balance = getAccountBalanceMinor(db, id, cutoff)
        rows += TotalsRow(id, c.getString(1), c.getString(3), currency, balance, null)
        val converted = toBaseMinor(db, balance, currency, baseCurrency)
        if (converted == null) unconverted = true else total += converted
      }
    }
    return SpendableData(rows, baseCurrency, total, unconverted)
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load spendable balance", error)
    return null
  } finally {
    db.close()
  }
}

fun getCreditCardsForWidget(context: Context): CreditCardsData? {
  val db = openReadOnlyDb(context) ?: return null
  try {
    val cutoff = startOfNextMonthEpochSeconds()
    val baseCurrency = getBaseCurrency(db)
    val rows = mutableListOf<TotalsRow>()
    var owed = 0L
    var limit = 0L
    var available = 0L
    var owedOnLimited = 0L
    var unconverted = false
    db.rawQuery(
      """
      SELECT id, name, color, currency, credit_limit_minor FROM accounts
      WHERE type = 'credit_card' ORDER BY sort_order ASC, id ASC
      """.trimIndent(),
      null,
    ).use { c ->
      while (c.moveToNext()) {
        val id = c.getLong(0)
        val currency = c.getString(3)
        val cardLimit = if (c.isNull(4)) null else c.getLong(4)
        val cardOwed = maxOf(0L, -getAccountBalanceMinor(db, id, cutoff))
        rows += TotalsRow(id, c.getString(1), c.getString(2), currency, cardOwed, cardLimit)
        val owedBase = toBaseMinor(db, cardOwed, currency, baseCurrency)
        if (owedBase == null) {
          unconverted = true
          continue
        }
        owed += owedBase
        if (cardLimit != null) {
          limit += toBaseMinor(db, cardLimit, currency, baseCurrency) ?: 0L
          available += toBaseMinor(db, maxOf(0L, cardLimit - cardOwed), currency, baseCurrency) ?: 0L
          owedOnLimited += owedBase
        }
      }
    }
    val usage = if (limit > 0) Math.round(owedOnLimited.toDouble() / limit * 100).toInt() else null
    return CreditCardsData(rows, baseCurrency, owed, limit, available, usage, unconverted)
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load credit cards", error)
    return null
  } finally {
    db.close()
  }
}

// Accounts that can be ticked for Spendable balance (no credit cards).
fun getSpendableOptions(context: Context): List<AccountTickOption> {
  val db = openReadOnlyDb(context) ?: return emptyList()
  try {
    val result = mutableListOf<AccountTickOption>()
    db.rawQuery(
      "SELECT id, name, type, spendable_enabled FROM accounts ORDER BY sort_order ASC, id ASC",
      null,
    ).use { c ->
      while (c.moveToNext()) {
        val type = c.getString(2)
        if (type !in SPENDABLE_TYPES) continue
        result += AccountTickOption(c.getLong(0), c.getString(1), type, countsAsSpendable(type, if (c.isNull(3)) null else c.getInt(3)))
      }
    }
    return result
  } catch (error: Exception) {
    Log.w("WidgetBridge", "Could not load spendable options", error)
    return emptyList()
  } finally {
    db.close()
  }
}

// accounts.spendable_enabled — the same setting as the Dashboard card's
// "Choose accounts", written the same way setSafeToSpendFlags writes its own.
fun setSpendableFlags(context: Context, changes: Map<Long, Boolean>) {
  if (changes.isEmpty()) return
  val db = openReadWriteDb(context)
  try {
    db.beginTransaction()
    try {
      changes.forEach { (id, counts) ->
        db.execSQL("UPDATE accounts SET spendable_enabled = ? WHERE id = ?", arrayOf<Any>(if (counts) 1 else 0, id))
      }
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  } finally {
    db.close()
  }
}
