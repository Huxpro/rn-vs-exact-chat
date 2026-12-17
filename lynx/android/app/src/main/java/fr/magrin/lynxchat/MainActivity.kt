package fr.magrin.lynxchat

import android.app.Activity
import android.os.Bundle
import android.view.WindowInsets
import android.widget.FrameLayout
import com.lynx.tasm.LynxViewBuilder
import com.lynx.tasm.TemplateData
import com.lynx.xelement.XElementBehaviors

/**
 * One full-screen LynxView, edge to edge: the page draws under the status and navigation bars itself, from the
 * insets passed in globalProps; the container's bottom padding makes room for the keyboard.
 */
class MainActivity : Activity() {
    private var loaded = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val view = LynxViewBuilder()
            .addBehaviors(XElementBehaviors().create())
            .build(this)
        val root = FrameLayout(this)
        root.addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        setContentView(root)
        // Insets come with the first layout pass, before the first frame is drawn.
        root.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars())
            val ime = insets.getInsets(WindowInsets.Type.ime())
            v.setPadding(0, 0, 0, maxOf(0, ime.bottom - bars.bottom))
            if (!loaded) {
                loaded = true
                val d = resources.displayMetrics.density
                // the conversation, shipped unchanged as a file and parsed by the page (PROMPT.md rule 1)
                val messages = assets.open("messages.json").use { it.readBytes().toString(Charsets.UTF_8) }
                view.updateGlobalProps(TemplateData.fromMap(mapOf("assets" to "asset:///assets/", "messages" to messages, "top" to bars.top / d, "bottom" to bars.bottom / d)))
                // read synchronously: the first frame is rendered from it on this thread (IFR)
                val bundle = assets.open("main.lynx.bundle").use { it.readBytes() }
                view.renderTemplateWithBaseUrl(bundle, TemplateData.empty(), "main.lynx.bundle")
            }
            insets
        }
    }
}
