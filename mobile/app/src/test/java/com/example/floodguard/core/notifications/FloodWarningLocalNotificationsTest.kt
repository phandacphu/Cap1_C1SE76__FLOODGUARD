package com.example.floodguard.core.notifications

import android.app.NotificationManager
import android.content.Context
import com.example.floodguard.data.local.AuthenticatedSessionSnapshot
import com.example.floodguard.data.local.SessionUser
import com.example.floodguard.data.repository.FloodWarningV2
import com.example.floodguard.data.repository.WarningZoneCoverage
import com.example.floodguard.data.repository.WarningZoneGroup
import com.example.floodguard.data.model.FloodLocationV2Evaluation
import com.example.floodguard.data.model.FloodLocationV2Match
import com.example.floodguard.data.model.FloodLocationV2Position
import com.example.floodguard.data.model.FloodLocationV2Status
import java.time.Instant
import java.util.UUID
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], manifest = Config.NONE)
class FloodWarningLocalNotificationsTest {
    private fun context(): Context =
        RuntimeEnvironment.getApplication()

    private fun manager() =
        context().getSystemService(NotificationManager::class.java)

    private fun session(accountId: String, role: String = "resident") =
        AuthenticatedSessionSnapshot(
            generation = 5,
            registrationId = UUID.randomUUID().toString(),
            user = SessionUser(id = accountId, role = role),
            accessToken = "test-jwt-not-in-intent"
        )

    private fun alert(id: String = "test-alert") =
        FloodWarningV2(
            id = id,
            title = "Tiêu đề mới từ API",
            content = "Nội dung mới từ API.",
            status = "active",
            scope = "all_published_zones",
            startAt = "2026-11-24T09:00:00Z",
            endAt = null,
            createdAt = "2026-11-24T09:00:00Z",
            updatedAt = "2026-11-24T09:00:00Z",
            revision = 1
        )

    private fun push(kind: String = "general") =
        FloodWarningV2Push.parse(
            mapOf(
                "schemaVersion" to "2",
                "eventId" to "test-event-$kind",
                "alertId" to "test-alert",
                "kind" to kind,
                "title" to "Tiêu đề cũ",
                "body" to "Nội dung cũ.",
                "createdAt" to "2026-11-24T09:00:00Z",
                "installationId" to "test-installation",
                "bindingId" to "test-binding"
            )
        ).getOrThrow()

    private fun evaluation(status: FloodLocationV2Status = FloodLocationV2Status.NEAR): FloodLocationV2Evaluation {
        val now = Instant.now()
        return FloodLocationV2Evaluation(
            installationId = "test-installation", bindingId = "test-binding", sequence = 1L,
            location = FloodLocationV2Position(16.0, 108.0), capturedAt = now.minusSeconds(1),
            receivedAt = now, accuracyM = 20.0, validUntil = now.plusSeconds(59), evaluatedAt = now,
            zonesRevision = "test", status = status, reason = null,
            coverage = WarningZoneCoverage("complete", 1, 1, emptyList()),
            matches = listOf(FloodLocationV2Match(
                "test-zone", WarningZoneGroup.LOW_LYING, "Test", status,
                if (status == FloodLocationV2Status.NEAR) 137.0 else null, "TEST", null
            )), activeAlertIds = listOf("test-alert")
        )
    }

    @Before
    fun clearNotifications() {
        manager().cancelAll()
    }

    @Test
    fun notificationCarriesExactAlertAndSessionWithoutJwt() {
        val session = session("account-a")
        val notifications = FloodWarningLocalNotifications(context())

        assertTrue(
            notifications.postVerified(session, push(), alert())
        )

        val posted = manager().activeNotifications.single()
        val notification = posted.notification
        val intent = shadowOf(notification.contentIntent).savedIntent

        assertEquals(
            FloodWarningLocalNotifications.CHANNEL_ID,
            notification.channelId
        )
        assertEquals(
            "Tiêu đề mới từ API",
            notification.extras
                .getCharSequence("android.title").toString()
        )
        assertEquals(
            "test-alert",
            intent.getStringExtra(
                FloodWarningLocalNotifications.EXTRA_ALERT_ID
            )
        )
        assertEquals(
            session.generation,
            intent.getLongExtra(
                FloodWarningLocalNotifications.EXTRA_GENERATION,
                -1
            )
        )
        assertEquals(
            session.registrationId,
            intent.getStringExtra(
                FloodWarningLocalNotifications.EXTRA_REGISTRATION
            )
        )
        assertFalse(
            intent.extras.toString().contains("test-jwt-not-in-intent")
        )
    }

    @Test
    fun cancellationDoesNotRemoveAnotherAccountsNotifications() {
        val notifications = FloodWarningLocalNotifications(context())
        val accountA = session("account-a")
        val accountB = session("account-b")

        assertTrue(
            notifications.postVerified(accountA, push(), alert())
        )
        assertTrue(
            notifications.postVerified(accountA, push("near"), alert(), evaluation())
        )
        assertTrue(
            notifications.postVerified(accountB, push(), alert())
        )

        assertEquals(3, manager().activeNotifications.size)

        notifications.cancelAlert(accountA, "test-alert")
        assertEquals(1, manager().activeNotifications.size)

        notifications.cancelAccount(accountB)
        assertEquals(0, manager().activeNotifications.size)
    }

    @Test
    fun controlInactiveAndWrongDetailAreNotPosted() {
        val notifications = FloodWarningLocalNotifications(context())
        val session = session("account-a")

        assertFalse(
            notifications.postVerified(
                session, push("deactivated"), alert()
            )
        )
        assertFalse(
            notifications.postVerified(
                session,
                push(),
                alert().copy(
                    status = "inactive",
                    endAt = "2026-11-24T09:01:00Z"
                )
            )
        )
        assertFalse(
            notifications.postVerified(
                session, push(), alert("another-alert")
            )
        )

        assertEquals(0, manager().activeNotifications.size)
    }

    @Test
    fun locationNotificationUsesFreshRegionMeaningInsteadOfDuplicatingBulletinOrPushText() {
        val notifications = FloodWarningLocalNotifications(context())
        val session = session("account-a")
        assertTrue(notifications.postVerified(session, push("near"), alert(), evaluation()))
        val near = manager().activeNotifications.single().notification
        assertEquals("Gần khu vực cảnh báo: Tiêu đề mới từ API", near.extras.getCharSequence("android.title").toString())
        assertEquals("Bạn đang gần vùng trũng, có nguy cơ ngập khi mưa lớn.", near.extras.getCharSequence("android.text").toString())
        assertFalse(near.extras.toString().contains("Nội dung cũ"))

        assertTrue(notifications.postVerified(session, push("inside"), alert(), evaluation(FloodLocationV2Status.INSIDE)))
        val inside = manager().activeNotifications.first { it.tag?.endsWith(":inside") == true }.notification
        assertEquals("Bạn đang trong vùng trũng, có nguy cơ ngập khi mưa lớn.", inside.extras.getCharSequence("android.text").toString())
    }

    @Test
    fun locationNotificationRejectsMissingExpiredMismatchedAndUnrelatedEvaluation() {
        val notifications = FloodWarningLocalNotifications(context())
        val session = session("account-a")
        val current = evaluation()
        for (value in listOf(
            null,
            current.copy(validUntil = Instant.now().minusSeconds(1)),
            current.copy(bindingId = "another-binding"),
            current.copy(installationId = "another-installation"),
            current.copy(activeAlertIds = listOf("another-alert")),
            current.copy(status = FloodLocationV2Status.INSIDE),
            current.copy(matches = emptyList())
        )) {
            assertFalse(notifications.postVerified(session, push("near"), alert(), value))
        }
        assertEquals(0, manager().activeNotifications.size)
    }

    @Test
    fun generalSupportsResidentAndRescueButNeverAdminOrRescueLocation() {
        val notifications = FloodWarningLocalNotifications(context())
        for (role in listOf("resident", "rescue")) {
            assertTrue(notifications.postVerified(session("account-$role", role), push(), alert()))
        }
        assertEquals(2, manager().activeNotifications.size)
        assertFalse(notifications.postVerified(session("account-admin", "admin"), push(), alert()))
        assertFalse(notifications.postVerified(session("account-rescue", "rescue"), push("near"), alert(), evaluation()))
        assertEquals(2, manager().activeNotifications.size)
    }
}
