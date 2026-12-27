plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Automatically enable Google Services when app/google-services.json is present
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

val ciVersionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
val ciVersionName = (project.findProperty("versionName") as String?) ?: "1.0.0"
val ciGithubRepo = (project.findProperty("githubRepo") as String?) ?: ""

android {
    namespace = "net.reelfren.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "net.reelfren.app"
        minSdk = 24
        targetSdk = 35
        versionCode = ciVersionCode
        versionName = ciVersionName

        buildConfigField("String", "TARGET_URL", "\"https://reelfren.net\"")
        buildConfigField("String", "PRIMARY_HOST", "\"reelfren.net\"")
        buildConfigField("String", "FCM_CHANNEL_ID", "\"reelfren_updates\"")
        buildConfigField("String", "FCM_CHANNEL_NAME", "\"Reelfren Alerts & Updates\"")
        buildConfigField("String", "FCM_TOPIC", "\"reelfren_general\"")
        buildConfigField("String", "GITHUB_REPO", "\"$ciGithubRepo\"")
    }

    signingConfigs {
        create("plotzy") {
            val customStore = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!customStore.isNullOrBlank() && file(customStore).exists()) {
                storeFile = file(customStore)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: "android"
                keyAlias = System.getenv("ANDROID_KEY_ALIAS") ?: "androiddebugkey"
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD") ?: "android"
            } else {
                storeFile = file("debug.keystore")
                storePassword = "android"
                keyAlias = "androiddebugkey"
                keyPassword = "android"
            }
            enableV1Signing = true
            enableV2Signing = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("plotzy")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("plotzy")
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("com.google.android.material:material:1.12.0")

    // Firebase Cloud Messaging for native push notifications
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging-ktx")
}
