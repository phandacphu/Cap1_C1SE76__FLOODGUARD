package com.example.floodguard.core.config

import com.example.floodguard.BuildConfig

object AppConfig {
    val BASE_URL: String =
        if (BuildConfig.DEBUG && BuildConfig.USE_LOCAL_API) {
            "http://127.0.0.1:5000/"
        } else {
            "https://floodguard-backend-demo.onrender.com/"
        }
}
