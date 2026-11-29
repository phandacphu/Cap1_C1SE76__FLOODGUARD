package com.example.floodguard.core.notifications

import java.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.json.JSONObject
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowLog

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], manifest = Config.NONE)
class FloodWarningPushTimingTest {
    @Test
    fun timingCorrelatesAlertAndKindWithoutPrivatePayloadOrDeviceData() {
        val push = FloodWarningV2Push.parse(mapOf(
            "schemaVersion" to "2", "eventId" to "test-event", "alertId" to "test-alert",
            "kind" to "near", "title" to "PRIVATE_TITLE", "body" to "PRIVATE_BODY",
            "createdAt" to "2026-11-29T12:00:00Z", "installationId" to "PRIVATE_INSTALLATION",
            "bindingId" to "PRIVATE_BINDING"
        )).getOrThrow()
        ShadowLog.clear()
        FloodWarningPushTiming.log("fcm_received", push, at = Instant.parse("2026-11-29T12:31:47Z"), elapsedRealtimeMs = 123L)
        val message = ShadowLog.getLogsForTag("FloodWarningTiming").single().msg
        val event = JSONObject(message)
        assertEquals("test-alert", event.getString("alertId"))
        assertEquals("test-event", event.getString("eventId"))
        assertEquals("near", event.getString("kind"))
        assertEquals(123L, event.getLong("elapsedRealtimeMs"))
        assertTrue(event.has("at"))
        for (privateValue in listOf("PRIVATE_TITLE", "PRIVATE_BODY", "PRIVATE_INSTALLATION", "PRIVATE_BINDING")) {
            assertFalse(message.contains(privateValue))
        }
    }
}
