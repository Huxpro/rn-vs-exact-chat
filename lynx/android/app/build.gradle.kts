plugins {
    id("com.android.application")
}

android {
    namespace = "fr.magrin.lynxchat"
    compileSdk = 36
    defaultConfig {
        applicationId = "fr.magrin.lynxchat"
        minSdk = 30
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        // one ABI (the test emulators and phones), like the RN build measured next to it
        ndk { abiFilters += listOf("arm64-v8a") }
    }
    buildTypes {
        release {
            // benchmark build: signed with the debug key so it installs anywhere; no R8, like Expo's default release
            signingConfig = signingConfigs.getByName("debug")
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // the JS bundle and the bitmaps live next to the iOS host, in lynx/dist and lynx/assets
    sourceSets["main"].assets.directories += listOf("../../dist", "build/generated/chat-assets")
}

// assets/<photos|waves|ui|icons>/ inside the APK, read by Fresco as asset:///assets/...
val copyChatAssets by tasks.registering(Copy::class) {
    from("../../assets")
    into(layout.buildDirectory.dir("generated/chat-assets/assets"))
}
// data/messages.json at the root of the APK's assets, read by MainActivity
val copyMessages by tasks.registering(Copy::class) {
    from("../../../data/messages.json")
    into(layout.buildDirectory.dir("generated/chat-assets"))
}
tasks.named("preBuild") { dependsOn(copyChatAssets, copyMessages) }

dependencies {
    val lynx = "4.2.0"
    implementation("org.lynxsdk.lynx:lynx:$lynx")
    implementation("org.lynxsdk.lynx:lynx-jssdk:$lynx")
    implementation("org.lynxsdk.lynx:lynx-trace:$lynx")
    implementation("org.lynxsdk.lynx:primjs:4.2.1")
    // <image>: LynxImageService on Fresco (versions from lynx-family/integrating-lynx-demo-projects)
    implementation("org.lynxsdk.lynx:lynx-service-image:$lynx")
    implementation("com.facebook.fresco:fresco:2.3.0")
    implementation("com.facebook.fresco:animated-gif:2.3.0")
    implementation("com.facebook.fresco:animated-webp:2.3.0")
    implementation("com.facebook.fresco:webpsupport:2.3.0")
    implementation("com.facebook.fresco:animated-base:2.3.0")
    // Fresco 2.3 pulls androidx.vectordrawable 1.0.0, whose two AARs share a namespace (AGP 9 rejects that)
    implementation("androidx.vectordrawable:vectordrawable-animated:1.2.0")
    // <textarea>
    implementation("org.lynxsdk.lynx:xelement:$lynx")
    implementation("org.lynxsdk.lynx:xelement-input:$lynx")
}
