package fr.magrin.lynxchat

import android.app.Application
import com.facebook.drawee.backends.pipeline.Fresco
import com.lynx.service.image.LynxImageService
import com.lynx.tasm.LynxEnv
import com.lynx.tasm.service.LynxServiceCenter

class ChatApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Fresco.initialize(this)
        LynxServiceCenter.inst().registerService(LynxImageService.getInstance())
        LynxEnv.inst().init(this, null, null, null)
    }
}
