package expo.modules.widgetbridge

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ColumnScope
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.semantics.contentDescription
import androidx.glance.semantics.semantics
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// The three "total + accounts" widgets — Safe to Spend (§5.20), Spendable
// balance and Credit Owed (§5.28) — share one layout so they look, resize and
// scroll the same: tap opens the app, "+" opens a new expense, long-press →
// Customise sets the opacity (and, for Spendable, which accounts count — the
// same setting as the Dashboard's "Choose accounts"). Opaque by default:
// widgets placed on 4.3.0 had a solid card, and configuration_optional means
// they never see the Customise screen.
internal const val TOTALS_DEFAULT_OPACITY_PCT = 100

// theme/palette.ts dark tokens, as in AccountsGlanceWidget.widgetColors.
private val CARD_BG = Color(0xFF1F1F1F)
private val TEXT_PRIMARY = Color(0xFFF2F2F3)
private val TEXT_SECONDARY = Color(0xFFA9A9AC)
private val TEXT_SUBTLE = Color(0xFF8E8E91)
private val ACCENT_FILL = Color(0xFF0D51FB)
private val DANGER = Color(0xFFFF6B6B)

// Laid out from the size the launcher actually gives (LocalSize,
// SizeMode.Exact) — the lesson from the Accounts widget (spec.md §5.11).
//   short (< 130dp): header + figure only, smaller "+".
//   otherwise: + the caption and the accounts as a swipeable list that takes
//   whatever height is left (the owner's choice 2026-11-30, matching how Safe
//   to Spend always worked) — no row-count estimate to get wrong.
//   narrow (< 200dp): short title and a smaller figure so ₹2,48,310.00 fits.
// Everything under the header is centred, so a widget taller than its rows
// splits the spare space instead of leaving a void at the bottom.
private val ROW_HEIGHT = 28.dp

private data class Fit(val short: Boolean, val narrow: Boolean)

@Composable
private fun currentFit(): Fit {
  val size = LocalSize.current
  return Fit(short = size.height < 130.dp, narrow = size.width < 200.dp)
}

// One account line, already formatted by the widget that owns it.
private data class WidgetRow(val id: Long, val name: String, val colorHex: String, val amount: String, val danger: Boolean)

class SafeToSpendGlanceWidget : GlanceAppWidget() {
  override val sizeMode = SizeMode.Exact

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val openApp = launchAppIntent(context)
    val icon = currentAppIconBitmap(context)
    provideContent {
      val prefs = currentState<Preferences>()
      // Bumped by WidgetBridgeModule.refreshAccountsWidget after any write,
      // and by the Customise screen.
      val dataVersion = prefs[KEY_DATA_VERSION] ?: 0
      val opacityPct = prefs[KEY_OPACITY_PCT] ?: TOTALS_DEFAULT_OPACITY_PCT
      val data by produceState<SafeToSpendData?>(null, dataVersion) {
        value = withContext(Dispatchers.IO) { getSafeToSpendForWidget(context) }
      }
      val fit = currentFit()
      TotalsFrame(if (fit.narrow) "Safe to spend" else "Safe to spend today", openApp, icon, opacityPct, fit) {
        val d = data
        when {
          d == null -> Message("Open Erebor to load")
          d.rows.isEmpty() -> Message("No accounts counted — turn on \"Count toward Safe to Spend\" on an account")
          else -> {
            val days = if (d.daysRemaining == 1) "1 day" else "${d.daysRemaining} days"
            Body(
              fit,
              formatMoney(d.totalBaseMinor, d.baseCurrency),
              "per day · $days left" + unconverted(d.hasUnconverted),
              d.rows.map { WidgetRow(it.id, it.name, it.colorHex, if (it.perDayMinor > 0) formatMoney(it.perDayMinor, it.currency) else "—", false) },
            )
          }
        }
      }
    }
  }
}

class SpendableGlanceWidget : GlanceAppWidget() {
  override val sizeMode = SizeMode.Exact

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val openApp = launchAppIntent(context)
    val icon = currentAppIconBitmap(context)
    provideContent {
      val prefs = currentState<Preferences>()
      val dataVersion = prefs[KEY_DATA_VERSION] ?: 0
      val opacityPct = prefs[KEY_OPACITY_PCT] ?: TOTALS_DEFAULT_OPACITY_PCT
      val data by produceState<SpendableData?>(null, dataVersion) {
        value = withContext(Dispatchers.IO) { getSpendableForWidget(context) }
      }
      val fit = currentFit()
      TotalsFrame(if (fit.narrow) "Spendable" else "Spendable balance", openApp, icon, opacityPct, fit) {
        val d = data
        when {
          d == null -> Message("Open Erebor to load")
          d.rows.isEmpty() -> Message("No accounts chosen. Long-press → Customise, or Choose accounts on the Dashboard")
          else -> {
            val n = if (d.rows.size == 1) "1 account" else "${d.rows.size} accounts"
            Body(
              fit,
              formatMoney(d.totalBaseMinor, d.baseCurrency),
              "$n · end of month" + unconverted(d.hasUnconverted),
              d.rows.map { WidgetRow(it.id, it.name, it.colorHex, formatMoney(it.amountMinor, it.currency), it.amountMinor < 0) },
            )
          }
        }
      }
    }
  }
}

class CreditCardsGlanceWidget : GlanceAppWidget() {
  override val sizeMode = SizeMode.Exact

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val openApp = launchAppIntent(context)
    val icon = currentAppIconBitmap(context)
    provideContent {
      val prefs = currentState<Preferences>()
      val dataVersion = prefs[KEY_DATA_VERSION] ?: 0
      val opacityPct = prefs[KEY_OPACITY_PCT] ?: TOTALS_DEFAULT_OPACITY_PCT
      val data by produceState<CreditCardsData?>(null, dataVersion) {
        value = withContext(Dispatchers.IO) { getCreditCardsForWidget(context) }
      }
      val fit = currentFit()
      TotalsFrame("Credit Owed", openApp, icon, opacityPct, fit) {
        val d = data
        when {
          d == null -> Message("Open Erebor to load")
          d.rows.isEmpty() -> Message("No credit cards yet")
          else -> {
            val usage = d.usagePercent
            val detail = if (d.limitBaseMinor > 0 && usage != null) {
              "${formatMoney(d.availableBaseMinor, d.baseCurrency)} available · $usage% used"
            } else {
              if (d.rows.size == 1) "1 card" else "${d.rows.size} cards"
            }
            // "over limit" lives in the caption: on a narrow widget it was cut
            // off the end of the card's name ("Old Card ·…"). The row's amount
            // is red.
            val over = d.rows.count { it.limitMinor != null && it.amountMinor > it.limitMinor }
            val overText = if (over == 0) "" else if (over == 1) " · 1 card over limit" else " · $over cards over limit"
            Body(
              fit,
              formatMoney(d.owedBaseMinor, d.baseCurrency),
              detail + overText + unconverted(d.hasUnconverted),
              d.rows.map {
                val isOver = it.limitMinor != null && it.amountMinor > it.limitMinor
                WidgetRow(it.id, it.name, it.colorHex, if (it.amountMinor == 0L) "Nothing owed" else formatMoney(it.amountMinor, it.currency), isOver)
              },
            )
          }
        }
      }
    }
  }
}

class SafeToSpendGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = SafeToSpendGlanceWidget()
}

class SpendableGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = SpendableGlanceWidget()
}

class CreditCardsGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = CreditCardsGlanceWidget()
}

private fun unconverted(has: Boolean) = if (has) " · some currencies not converted" else ""

@Composable
private fun TotalsFrame(
  title: String,
  openApp: Intent,
  icon: Bitmap,
  opacityPct: Int,
  fit: Fit,
  content: @Composable ColumnScope.() -> Unit,
) {
  val plus = if (fit.short) 32.dp else 40.dp
  Column(
    modifier = GlanceModifier
      .fillMaxSize()
      .cornerRadius(24.dp)
      .background(CARD_BG.copy(alpha = opacityPct.coerceIn(0, 100) / 100f))
      .padding(if (fit.short) 12.dp else 16.dp)
      .clickable(actionStartActivity(openApp)),
  ) {
    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
      Image(
        provider = ImageProvider(icon),
        contentDescription = null,
        modifier = GlanceModifier.size(18.dp).cornerRadius(9.dp),
      )
      Spacer(GlanceModifier.width(8.dp))
      Text(
        title,
        maxLines = 1,
        style = TextStyle(fontSize = 12.sp, color = ColorProvider(TEXT_SECONDARY)),
        modifier = GlanceModifier.defaultWeight(),
      )
      Box(
        modifier = GlanceModifier
          .size(plus)
          .cornerRadius(plus / 2)
          .background(ACCENT_FILL)
          .clickable(actionStartActivity(newTransactionIntent("expense")))
          .semantics { contentDescription = "Add expense" },
        contentAlignment = Alignment.Center,
      ) {
        Text("+", style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = ColorProvider(Color.White)))
      }
    }
    Column(
      modifier = GlanceModifier.fillMaxWidth().defaultWeight(),
      verticalAlignment = Alignment.CenterVertically,
      content = content,
    )
  }
}

@Composable
private fun Message(text: String) {
  Text(
    text,
    maxLines = 3,
    style = TextStyle(fontSize = 13.sp, color = ColorProvider(TEXT_PRIMARY)),
    modifier = GlanceModifier.padding(top = 6.dp),
  )
}

// The figure, its caption, and (when there's room and more than one
// account) the swipeable list.
@Composable
private fun Body(fit: Fit, figure: String, caption: String, rows: List<WidgetRow>) {
  val figureSize = if (fit.narrow || fit.short) 22.sp else 28.sp
  Text(figure, maxLines = 1, style = TextStyle(fontSize = figureSize, fontWeight = FontWeight.Bold, color = ColorProvider(TEXT_PRIMARY)))
  if (fit.short) return
  Text(caption, maxLines = 2, style = TextStyle(fontSize = 11.sp, color = ColorProvider(TEXT_SUBTLE)))
  if (rows.size < 2) return
  Spacer(GlanceModifier.height(8.dp))
  LazyColumn(modifier = GlanceModifier.fillMaxWidth()) {
    items(rows, itemId = { it.id }) { row ->
      Row(
        modifier = GlanceModifier.fillMaxWidth().height(ROW_HEIGHT),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Box(modifier = GlanceModifier.size(8.dp).cornerRadius(4.dp).background(parseColor(row.colorHex))) {}
        Spacer(GlanceModifier.width(8.dp))
        Text(
          row.name,
          maxLines = 1,
          style = TextStyle(fontSize = 13.sp, color = ColorProvider(TEXT_PRIMARY)),
          modifier = GlanceModifier.defaultWeight(),
        )
        Text(
          row.amount,
          maxLines = 1,
          style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium, color = ColorProvider(if (row.danger) DANGER else TEXT_PRIMARY)),
        )
      }
    }
  }
}

private fun parseColor(hex: String): Color =
  try { Color(android.graphics.Color.parseColor(hex)) } catch (_: Exception) { TEXT_SUBTLE }
