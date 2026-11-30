package com.example.floodguard.core.notifications

import android.os.SystemClock
import android.util.Log
import com.example.floodguard.BuildConfig
import java.time.Instant
import org.json.JSONObject


internal object FloodWarningPushTiming {
    fun log(
        stage: String,
        push: FloodWarningV2Push,
        code: String? = null,
        durationMs: Long? = null,
        at: Instant = Instant.now(),
        elapsedRealtimeMs: Long = SystemClock.elapsedRealtime()
    ) {
        if (!BuildConfig.DEBUG) return

        runCatching {
            val event = JSONObject()
                .put("at", at.toString())
                .put("elapsedRealtimeMs", elapsedRealtimeMs)
                .put("stage", stage)
                .put("alertId", push.alertId)
                .put("eventId", push.eventId)
                .put("kind", push.kind.wireValue)
            code?.let { event.put("code", it) }
            durationMs?.let { event.put("durationMs", it) }
            Log.i("FloodWarningTiming", event.toString())
        }
    }
}
