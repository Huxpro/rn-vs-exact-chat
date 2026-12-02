package com.margelo.nitro.app.textmeasure

class HybridTextMeasure : HybridTextMeasureSpec() {
  override fun getMessage(): String = "Hello from TextMeasure"

  companion object : HybridTextMeasureSpec.Companion {
    override fun constructor() = HybridTextMeasure()
  }
}
