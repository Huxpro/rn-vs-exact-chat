package com.margelo.nitro.app.textmeasure

import android.text.TextUtils
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import com.margelo.nitro.renderer.AndroidHost

// Android counterpart of ios/HybridTextMeasure.swift: the same TextView setup as NitroUI's HybridLabel (system font,
// no font padding, sp sizes), measured the way its layout node measures it, so heights match what <Text> renders.
class HybridTextMeasure : HybridTextMeasureSpec() {
  private val label = TextView(AndroidHost.context).apply {
    // detached, so it needs its own layout params before setText
    layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    includeFontPadding = false
    ellipsize = TextUtils.TruncateAt.END
  }

  override val screenWidth: Double
    get() {
      val metrics = label.resources.displayMetrics
      return (metrics.widthPixels / metrics.density).toDouble()
    }

  override fun heights(texts: Array<String>, fontSize: Double, width: Double): DoubleArray {
    val metrics = label.resources.displayMetrics
    label.setTextSize(TypedValue.COMPLEX_UNIT_PX, TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, fontSize.toFloat(), metrics))
    val widthSpec = View.MeasureSpec.makeMeasureSpec(kotlin.math.ceil(width * metrics.density).toInt(), View.MeasureSpec.AT_MOST)
    val heightSpec = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
    return DoubleArray(texts.size) { i ->
      label.text = texts[i]
      label.measure(widthSpec, heightSpec)
      (label.measuredHeight / metrics.density).toDouble()
    }
  }

  override fun readBundleFile(name: String): String =
    AndroidHost.context.assets.open(name).use { it.readBytes().toString(Charsets.UTF_8) }

  companion object : HybridTextMeasureSpec.Companion {
    override fun constructor(): HybridTextMeasure = HybridTextMeasure()
  }
}
