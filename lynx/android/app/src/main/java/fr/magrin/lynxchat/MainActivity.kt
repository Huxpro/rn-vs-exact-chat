package fr.magrin.lynxchat

import android.app.Activity
import android.os.Bundle
import com.lynx.tasm.LynxViewBuilder
import com.lynx.tasm.TemplateData
import com.lynx.xelement.XElementBehaviors

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = LynxViewBuilder()
            .addBehaviors(XElementBehaviors().create())
            .build(this)
        setContentView(view)
        // Read the bundle synchronously: the first frame is rendered from it on this thread (IFR).
        val bundle = assets.open("main.lynx.bundle").use { it.readBytes() }
        view.updateGlobalProps(TemplateData.fromMap(mapOf("assets" to "asset:///assets/", "top" to 0, "bottom" to 0)))
        view.renderTemplateWithBaseUrl(bundle, TemplateData.empty(), "main.lynx.bundle")
    }
}
