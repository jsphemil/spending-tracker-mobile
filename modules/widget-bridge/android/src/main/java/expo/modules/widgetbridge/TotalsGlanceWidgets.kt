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

// "Spendable balance" and "Credit cards" (spec.md §5.28): the Dashboard
// cards of the same names as widgets — the total, plus a row per account
// when the widget is tall enough. Same look and controls as Safe to Spend:
// tap opens the app, "+" opens a new expense, long-press → Customise sets
// the opacity (and, for Spendable, which accounts count — the same setting
// as the Dashboard's "Choose accounts").
internal const val TOTALS_DEFAULT_OPACITY_PCT = 100

// theme/palette.ts dark tokens, as in SafeToSpendGlanceWidget.
private val CARD_BG = Color(0xFF1F1F1F)
private val TEXT_PRIMARY = Color(0xFFF2F2F3)
private val TEXT_SECONDARY = Color(0xFFA9A9AC)
private val TEXT_SUBTLE = Color(0xFF8E8E91)
private val ACCENT_FILL = Color(0xFF0D51FB)
private val DANGER = Color(0xFFFF6B6B)

// Laid out from the size the launcher actually gives (LocalSize, SizeMode.Exact),
// not a fixed height — the lesson from the Accounts widget (spec.md §5.11):
// fixed heights clip in one direction and leave a void in the other.
//   short (< 130dp): header + figure only, smaller "+".
//   otherwise: + the caption, then as many WHOLE account rows as the height
//   left over holds. Rows are fixed-height and counted, never a scrolling
//   list: a LazyColumn cut its last row in half at the default 3x2 size.
//   Rows that don't fit become "+N more".
// Narrow (< 200dp) uses a smaller figure so ₹2,48,310.00 isn't cut off.
private val ROW_HEIGHT = 28.dp
// Glance containers hold at most 10 children; rows + "+N more" stay under it.
private const val MAX_ROW_SLOTS = 8

private data class Fit(val short: Boolean, val narrow: Boolean, val rowSlots: Int)

@Composable
private fun currentFit(): Fit {
  val size = LocalSize.current
  val short = size.height < 130.dp
  val narrow = size.width < 200.dp
  // padding + header + figure (22sp when narrow, else 28sp) + caption (two
  // lines when narrow) + gap
  val used = 32.dp + 40.dp + (if (narrow) 30.dp else 38.dp) + (if (narrow) 30.dp else 16.dp) + 8.dp
  val slots = if (short) 0 else ((size.height - used) / ROW_HEIGHT).toInt().coerceIn(0, MAX_ROW_SLOTS)
  return Fit(short, narrow, slots)
}

// Rows only when there's more than one account and either all of them fit
// or at least one row plus "+N more" does.
private fun Fit.showRows(count: Int) = count > 1 && (rowSlots >= count || rowSlots >= 2)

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
            Headline(formatMoney(d.totalBaseMinor, d.baseCurrency), fit)
            val n = if (d.rows.size == 1) "1 account" else "${d.rows.size} accounts"
            if (!fit.short) Caption("$n · end of month" + if (d.hasUnconverted) " · some currencies not converted" else "")
            if (fit.showRows(d.rows.size)) {
              Rows(d.rows, fit.rowSlots) { row ->
                AmountText(formatMoney(row.amountMinor, row.currency), if (row.amountMinor < 0) DANGER else TEXT_PRIMARY)
              }
            }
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
      TotalsFrame(if (fit.narrow) "Cards owed" else "Credit cards owed", openApp, icon, opacityPct, fit) {
        val d = data
        when {
          d == null -> Message("Open Erebor to load")
          d.rows.isEmpty() -> Message("No credit cards yet")
          else -> {
            Headline(formatMoney(d.owedBaseMinor, d.baseCurrency), fit)
            val usage = d.usagePercent
            val detail = if (d.limitBaseMinor > 0 && usage != null) {
              "${formatMoney(d.availableBaseMinor, d.baseCurrency)} available · $usage% used"
            } else {
              if (d.rows.size == 1) "1 card" else "${d.rows.size} cards"
            }
            if (!fit.short) Caption(detail + if (d.hasUnconverted) " · some currencies not converted" else "")
            if (fit.showRows(d.rows.size)) {
              // "over limit" goes with the name, which shortens gracefully;
              // on the amount it squeezed the name out at narrow widths.
              val over = { row: TotalsRow -> row.limitMinor != null && row.amountMinor > row.limitMinor }
              Rows(d.rows, fit.rowSlots, nameOf = { if (over(it)) "${it.name} · over limit" else it.name }) { row ->
                AmountText(
                  if (row.amountMinor == 0L) "Nothing owed" else formatMoney(row.amountMinor, row.currency),
                  if (over(row)) DANGER else TEXT_PRIMARY,
                )
              }
            }
          }
        }
      }
    }
  }
}

class SpendableGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = SpendableGlanceWidget()
}

class CreditCardsGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget = CreditCardsGlanceWidget()
}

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
    // Centred in the height under the header: with fewer accounts than the
    // widget has room for, the spare space splits above and below instead of
    // pooling as a void at the bottom.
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

@Composable
private fun Headline(text: String, fit: Fit) {
  val size = if (fit.narrow || fit.short) 22.sp else 28.sp
  Text(text, maxLines = 1, style = TextStyle(fontSize = size, fontWeight = FontWeight.Bold, color = ColorProvider(TEXT_PRIMARY)))
}

@Composable
private fun Caption(text: String) {
  Text(text, maxLines = 2, style = TextStyle(fontSize = 11.sp, color = ColorProvider(TEXT_SUBTLE)))
}

@Composable
private fun AmountText(text: String, color: Color) {
  Text(text, style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium, color = ColorProvider(color)))
}

@Composable
private fun Rows(
  rows: List<TotalsRow>,
  slots: Int,
  nameOf: (TotalsRow) -> String = { it.name },
  amount: @Composable (TotalsRow) -> Unit,
) {
  val shown = if (rows.size <= slots) rows else rows.take(slots - 1)
  Spacer(GlanceModifier.height(8.dp))
  Column(modifier = GlanceModifier.fillMaxWidth()) {
    shown.forEach { row ->
      Row(
        modifier = GlanceModifier.fillMaxWidth().height(ROW_HEIGHT),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Box(modifier = GlanceModifier.size(8.dp).cornerRadius(4.dp).background(parseColor(row.colorHex))) {}
        Spacer(GlanceModifier.width(8.dp))
        Text(
          nameOf(row),
          maxLines = 1,
          style = TextStyle(fontSize = 13.sp, color = ColorProvider(TEXT_PRIMARY)),
          modifier = GlanceModifier.defaultWeight(),
        )
        amount(row)
      }
    }
    if (shown.size < rows.size) {
      Text(
        "+${rows.size - shown.size} more",
        maxLines = 1,
        style = TextStyle(fontSize = 12.sp, color = ColorProvider(TEXT_SUBTLE)),
        modifier = GlanceModifier.height(ROW_HEIGHT).padding(start = 16.dp, top = 6.dp),
      )
    }
  }
}

private fun parseColor(hex: String): Color =
  try { Color(android.graphics.Color.parseColor(hex)) } catch (_: Exception) { TEXT_SUBTLE }
