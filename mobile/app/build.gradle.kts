plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.secrets.gradle.plugin)
    id("com.google.gms.google-services")
}

android {
    namespace = "com.example.floodguard"

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "com.example.floodguard"

        minSdk = 26
        targetSdk = 37

        versionCode = 1
        versionName = "1.0"

        testInstrumentationRunner =
            "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        debug {
            val localApi = providers.gradleProperty("floodguardLocalApi")
                .map { it == "true" }
                .getOrElse(false)

            buildConfigField(
                "boolean",
                "USE_LOCAL_API",
                localApi.toString()
            )
        }
        release {
            buildConfigField("boolean", "USE_LOCAL_API", "false")
            optimization {
                enable = false
            }
        }
    }

    compileOptions {
        sourceCompatibility =
            JavaVersion.VERSION_11

        targetCompatibility =
            JavaVersion.VERSION_11
    }
}

dependencies {

    implementation(
        platform(
            libs.androidx.compose.bom
        )
    )

    // =========================
    // COMPOSE
    // =========================

    implementation(
        libs.androidx.activity.compose
    )

    implementation(
        libs.androidx.compose.material3
    )

    implementation(
        libs.androidx.compose.ui
    )

    implementation(
        libs.androidx.compose.ui.graphics
    )

    implementation(
        libs.androidx.compose.ui.tooling.preview
    )


    // =========================
    // ANDROID CORE
    // =========================

    implementation(
        libs.androidx.core.ktx
    )

    implementation(
        libs.androidx.lifecycle.runtime.ktx
    )


    // =========================
    // MATERIAL ICONS
    // =========================

    implementation(
        "androidx.compose.material:material-icons-extended"
    )


    // =========================
    // VIEWMODEL
    // =========================

    implementation(
        "androidx.lifecycle:lifecycle-viewmodel-compose:2.11.0"
    )


    // =========================
    // LIFECYCLE COMPOSE
    // =========================

    implementation(
        "androidx.lifecycle:lifecycle-runtime-compose:2.11.0"
    )


    // =========================
    // NAVIGATION
    // =========================

    implementation(
        "androidx.navigation:navigation-compose:2.9.5"
    )


    // =========================
    // RETROFIT - CALL API
    // =========================

    implementation(
        "com.squareup.retrofit2:retrofit:2.11.0"
    )

    implementation(
        "com.squareup.retrofit2:converter-gson:2.11.0"
    )


    // =========================
    // OKHTTP
    // =========================

    implementation(
        "com.squareup.okhttp3:okhttp:4.12.0"
    )

    implementation(
        "com.squareup.okhttp3:logging-interceptor:4.12.0"
    )


    // =========================
    // DATASTORE - SAVE TOKEN
    // =========================

    implementation(
        "androidx.datastore:datastore-preferences:1.1.7"
    )
    // =========================
    // GOOGLE MAPS
    // =========================

    implementation(
        libs.maps.compose
    )
    implementation(
        libs.play.services.location
    )

    // =========================
    // COROUTINES - GOOGLE PLAY SERVICES
    // =========================

    implementation(
        "org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.10.2"
    )

    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))

    implementation("com.google.firebase:firebase-messaging")

    implementation("androidx.work:work-runtime:2.12.0")


    // =========================
    // TEST
    // =========================

    testImplementation(
        libs.junit
    )


    testImplementation(
        "org.robolectric:robolectric:4.16"
    )

    testImplementation(
        "com.squareup.okhttp3:mockwebserver:4.12.0"
    )

    testImplementation(
        "org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2"
    )


    androidTestImplementation(
        platform(
            libs.androidx.compose.bom
        )
    )

    androidTestImplementation(
        libs.androidx.compose.ui.test.junit4
    )

    androidTestImplementation(
        libs.androidx.espresso.core
    )

    androidTestImplementation(
        libs.androidx.junit
    )

    debugImplementation(
        libs.androidx.compose.ui.test.manifest
    )

    debugImplementation(
        libs.androidx.compose.ui.tooling
    )
}