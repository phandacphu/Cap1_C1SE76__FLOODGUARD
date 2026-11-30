package com.example.floodguard.ui.screens.sos

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.floodguard.ui.components.ResidentTopBar
import com.example.floodguard.ui.theme.StatusBarAppearance

private val StatusBackground = Color(0xFF071521)
private val StatusCard = Color(0xFF102638)
private val StatusCyan = Color(0xFF20D7FF)
private val StatusMuted = Color(0xFF91A9B9)

@Composable
fun SosStatusScreen(
    state: SosStatusUiState,
    onRefresh: () -> Unit,
    onBack: () -> Unit,
    historyState: ResidentSosEventHistoryState =
        ResidentSosEventHistoryState(),
    gpsContent: @Composable () -> Unit = {}
) {

    StatusBarAppearance(darkIcons = false)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(StatusBackground)
            .navigationBarsPadding()
    ) {
        ResidentTopBar(
            title = "Trạng thái SOS",
            onBack = onBack
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {

            state.error?.let { error ->
                Text(
                    text = error,
                    color = Color(0xFFFFB4AB)
                )

                if (state.request != null) {
                    Text(
                        text = "Đang hiển thị dữ liệu từ lần tải thành công trước.",
                        color = StatusMuted,
                        fontSize = 13.sp
                    )
                }
            }

            state.request?.let { request ->
                Surface(
                    color = StatusCard,
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        SosStatusField("Mã yêu cầu", request.id)

                        SosStatusField(
                            "Tình trạng",
                            residentSosStateLabel(request.state)
                        )

                        SosStatusField(
                            "Tình huống",
                            request.situations
                                ?.takeIf { it.isNotEmpty() }
                                ?.joinToString(", ") {
                                    residentSosSituationLabel(it)
                                }
                        )

                        SosStatusField(
                            "Số người cần hỗ trợ",
                            request.numberOfPeople
                                ?.takeIf { it > 0 }
                                ?.toString()
                        )

                        SosStatusField(
                            "Mức nước",
                            residentSosWaterLabel(request.waterLevel)
                        )

                        SosStatusField("Ghi chú", request.note)

                        SosStatusField(
                            "Thời gian gửi",
                            residentSosTime(request.createdAt)
                        )

                        if (request.state == "rescued") {
                            SosStatusField(
                                "Thời gian hoàn tất",
                                residentSosTime(request.completedAt)
                            )
                        }

                        SosStatusField(
                            "Vị trí ban đầu",
                            residentSosPosition(request.initialLocation)
                        )

                        SosStatusField(
                            "Vị trí cập nhật gần nhất",
                            residentSosPosition(request.location)
                        )

                        SosStatusField(
                            "Thời gian cập nhật yêu cầu",
                            residentSosTime(request.updatedAt)
                        )
                    }
                }
            }

            if (state.request != null) {
                gpsContent()
                ResidentSosEventHistory(historyState)
            }

            OutlinedButton(
                onClick = onRefresh,
                enabled = !state.isLoading,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = if (state.error != null) "Thử lại" else "Làm mới",
                    color = StatusCyan
                )
            }
        }
    }
}

@Composable
private fun SosStatusField(label: String, value: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(
            text = label,
            color = StatusMuted,
            fontSize = 12.sp
        )

        Text(
            text = value?.takeIf { it.isNotBlank() } ?: "Chưa có thông tin",
            color = Color.White,
            fontSize = 15.sp
        )
    }
}