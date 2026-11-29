package com.example.floodguard.ui.screens.warning

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.floodguard.core.notifications.NotificationDeviceRuntime
import com.example.floodguard.data.local.SessionManager
import com.example.floodguard.data.model.FloodLocationV2Status
import com.example.floodguard.data.repository.WarningZoneGroup
import java.time.Instant
import java.util.Locale

@Composable
fun FloodWarningLocationSection(
    sessionManager: SessionManager,
    runtime: NotificationDeviceRuntime,
    onOpen: (String) -> Unit,
    activeAlertIds: Set<String>? = null
) {
    val sessionFlow = remember(sessionManager) {
        sessionManager.authenticatedSessionFlow
    }
    val session by sessionFlow.collectAsStateWithLifecycle(
        initialValue = null
    )
    val locationState by runtime.locationState.collectAsStateWithLifecycle()

    val currentSession = session
    val sameSession =
        currentSession != null &&
                currentSession.user.role == "resident" &&
                locationState.generation == currentSession.generation

    val localReason =
        if (sameSession) locationState.reason else "stopped"

    val blocked = localReason in setOf(
        "permission_denied",
        "location_disabled",
        "offline"
    )

    val candidate = if (sameSession && !blocked) {
        locationState.evaluation?.forDisplayAt(Instant.now())
    } else {
        null
    }

    // Khi danh sách bản tin thay đổi, chờ đánh giá phù hợp bản tin mới.
    val evaluation = candidate?.takeIf {
        activeAlertIds == null ||
                it.activeAlertIds.toSet() == activeAlertIds
    }

    val noActiveAlerts =
        activeAlertIds?.isEmpty() == true ||
                evaluation?.activeAlertIds?.isEmpty() == true

    val hasActive = evaluation?.activeAlertIds?.isNotEmpty() == true
    val status = evaluation?.status

    val insideCurrentFlood = evaluation?.matches?.any {
        it.relation == FloodLocationV2Status.INSIDE &&
                it.group == WarningZoneGroup.CURRENT_FLOOD
    } == true

    val accent = when {
        !hasActive -> Color(0xFF8FA6B8)
        insideCurrentFlood -> Color(0xFFFF5A46)
        status == FloodLocationV2Status.INSIDE ||
                status == FloodLocationV2Status.NEAR -> Color(0xFFFFB74D)
        status == FloodLocationV2Status.FAR -> Color(0xFF00C8ED)
        else -> Color(0xFF8FA6B8)
    }

    val message = when {
        blocked -> locationUnknownMessage(localReason)

        noActiveAlerts ->
            "Hiện chưa có bản tin cảnh báo đang bật."

        insideCurrentFlood ->
            "Vị trí của bạn nằm trong khu vực được ghi nhận ngập hiện tại."

        status == FloodLocationV2Status.INSIDE ->
            "Vị trí của bạn nằm trong khu vực từng ngập hoặc vùng trũng. " +
                    "Cần chú ý nguy cơ ngập khi mưa lớn."

        status == FloodLocationV2Status.NEAR ->
            "Có khu vực cảnh báo trong phạm vi 500 m quanh vị trí của bạn."

        status == FloodLocationV2Status.FAR ->
            "Vị trí của bạn nằm ngoài các vùng cảnh báo và phạm vi lân cận 500 m. " +
                    "Hãy tiếp tục theo dõi thông tin và diễn biến thực tế."

        candidate != null && evaluation == null ->
            "Đang cập nhật cảnh báo cho bản tin mới."

        else -> locationUnknownMessage(
            evaluation?.reason ?: localReason
        )
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = Color(0xFF0B1726)
        ),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.65f))
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "CẢNH BÁO THEO VỊ TRÍ",
                color = Color(0xFFF4F7FA),
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp
            )

            Text(
                text = message,
                color = accent,
                fontSize = 14.sp
            )

            if (
                hasActive &&
                (
                        status == FloodLocationV2Status.INSIDE ||
                                status == FloodLocationV2Status.NEAR
                        )
            ) {
                // Backend đã sắp vùng chứa vị trí trước, rồi vùng gần theo khoảng cách.
                val allMatches = evaluation?.matches.orEmpty()
                val displayedMatches = allMatches.take(4)

                displayedMatches.forEachIndexed { index, match ->
                    val groupLabel = when (match.group) {
                        WarningZoneGroup.CURRENT_FLOOD ->
                            "Vùng ngập hiện tại"
                        WarningZoneGroup.HISTORICAL_FLOOD ->
                            "Khu vực từng ngập"
                        WarningZoneGroup.LOW_LYING ->
                            "Vùng trũng"
                    }

                    val suppliedName = match.name
                        ?.trim()
                        ?.takeIf { it.isNotEmpty() }

                    // Không tự đặt tên địa danh khi nguồn chưa cung cấp.
                    val displayName = suppliedName ?: groupLabel

                    val relationText =
                        if (match.relation == FloodLocationV2Status.INSIDE) {
                            "Vị trí của bạn nằm trong khu vực này."
                        } else {
                            match.distanceToBoundaryM?.let { distance ->
                                val formatted = String.format(
                                    Locale.forLanguageTag("vi-VN"),
                                    "%.0f",
                                    distance
                                )
                                "Cách ranh giới khu vực khoảng $formatted m."
                            } ?: "Gần vị trí của bạn."
                        }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "${index + 1}. $displayName",
                            color = Color(0xFFF4F7FA),
                            fontWeight = FontWeight.SemiBold
                        )

                        val relationLabel =
                            if (match.relation == FloodLocationV2Status.INSIDE) {
                                "Trong vùng"
                            } else {
                                "Ở gần"
                            }

                        Text(
                            text = "$groupLabel · $relationLabel",
                            color = Color(0xFF8FA6B8),
                            fontSize = 12.sp
                        )

                        if (match.relation == FloodLocationV2Status.NEAR) {
                            Text(
                                text = relationText,
                                color = Color(0xFFFFB74D),
                                fontSize = 13.sp
                            )
                        }
                    }
                }

                if (allMatches.size > displayedMatches.size) {
                    Text(
                        text = "Hiển thị ${displayedMatches.size}/${allMatches.size} vùng liên quan.",
                        color = Color(0xFF8FA6B8),
                        fontSize = 12.sp
                    )
                }

                val groups = displayedMatches
                    .map { it.group }
                    .toSet()

                val riskNote = when {
                    WarningZoneGroup.HISTORICAL_FLOOD in groups &&
                            WarningZoneGroup.LOW_LYING in groups ->
                        "Khu vực từng ngập và vùng trũng có nguy cơ ngập khi mưa lớn; " +
                                "chưa xác nhận hiện đang ngập."

                    WarningZoneGroup.HISTORICAL_FLOOD in groups ->
                        "Khu vực này từng xảy ra ngập; chưa xác nhận hiện đang ngập."

                    WarningZoneGroup.LOW_LYING in groups ->
                        "Vùng trũng có nguy cơ ngập khi mưa lớn."

                    else -> null
                }

                riskNote?.let {
                    Text(
                        text = it,
                        color = Color(0xFF8FA6B8),
                        fontSize = 12.sp
                    )
                }
            }

            // Không lặp thêm chú thích khi thông báo chính đã là thiếu dữ liệu.
            if (
                hasActive &&
                evaluation?.coverage?.status == "partial" &&
                status != FloodLocationV2Status.UNKNOWN
            ) {
                Text(
                    text = "Một số vùng chưa đủ dữ liệu để đánh giá.",
                    color = Color(0xFFFFB74D),
                    fontSize = 12.sp
                )
            }

            val refreshing =
                sameSession && locationState.isRefreshing

            TextButton(
                onClick = runtime::refreshLocation,
                enabled = !refreshing
            ) {
                Text(
                    text = if (refreshing) {
                        "Đang cập nhật…"
                    } else {
                        "Cập nhật vị trí"
                    },
                    color = if (refreshing) {
                        Color(0xFF8FA6B8)
                    } else {
                        Color(0xFF00C8ED)
                    }
                )
            }
        }
    }
}

private fun locationUnknownMessage(reason: String?): String =
    when (reason) {
        "permission_denied" ->
            "Cho phép truy cập vị trí để nhận cảnh báo tại nơi bạn đang ở."

        "location_disabled" ->
            "Bật Vị trí trên điện thoại để cập nhật cảnh báo."

        "offline" ->
            "Không có kết nối Internet. Chưa thể cập nhật cảnh báo."

        "acquiring_location" ->
            "Đang xác định vị trí để cập nhật cảnh báo."

        "no_fix" ->
            "Chưa lấy được vị trí. Hãy thử lại ở nơi thoáng hơn."

        "stale_location" ->
            "Vị trí trước đã hết hiệu lực. Vui lòng cập nhật lại."

        "poor_accuracy" ->
            "Vị trí chưa đủ chính xác để đánh giá cảnh báo."

        "incomplete_zone_data", "zone_data_unavailable", "no_zones" ->
            "Chưa đủ dữ liệu vùng để đánh giá nguy cơ tại vị trí của bạn."

        "invalid_location_time" ->
            "Thời gian vị trí không hợp lệ. Hãy kiểm tra giờ điện thoại."

        "context_changed" ->
            "Thông tin phiên đã thay đổi. Vui lòng cập nhật lại vị trí."

        "no_active_alert" ->
            "Hiện chưa có bản tin cảnh báo đang bật."

        "location_sync_failed", "location_runtime_error" ->
            "Chưa cập nhật được cảnh báo. Vui lòng thử lại."

        else ->
            "Chưa xác định được cảnh báo tại vị trí của bạn."
    }