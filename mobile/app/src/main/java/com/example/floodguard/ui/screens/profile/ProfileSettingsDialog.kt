package com.example.floodguard.ui.screens.profile

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.floodguard.BuildConfig

@Composable
fun ProfileSettingsDialog(
    action: String,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current

    var error by remember(action) {
        mutableStateOf<String?>(null)
    }

    fun openIntent(intent: Intent) {
        error = null

        try {
            context.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            error = "Thiết bị không có ứng dụng phù hợp."
        } catch (_: SecurityException) {
            error = "Thiết bị không cho phép mở chức năng này."
        }
    }

    fun appSettingsIntent(): Intent {
        return Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:${context.packageName}")
        )
    }

    val title = when (action) {
        "privacy" -> "Quản lý quyền riêng tư"
        "help" -> "Trung tâm trợ giúp"
        else -> "Về FLOODGUARD"
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF102638),
        titleContentColor = Color.White,
        textContentColor = Color(0xFFD9E5F0),

        title = {
            Text(title)
        },

        text = {
            Column(
                modifier = Modifier
                    .heightIn(max = 460.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                when (action) {
                    "privacy" -> {
                        Text(
                            "Vị trí được sử dụng cho bản đồ, tìm điểm " +
                                    "tránh trú và hỗ trợ yêu cầu SOS."
                        )

                        Text(
                            "Bạn có thể cấp hoặc thu hồi quyền vị trí " +
                                    "trong phần cài đặt ứng dụng của Android."
                        )

                        OutlinedButton(
                            onClick = {
                                openIntent(appSettingsIntent())
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                "Mở cài đặt quyền vị trí",
                                color = Color(0xFF20D7FF)
                            )
                        }

                        Text(
                            "Quyền hiển thị thông báo được quản lý " +
                                    "trong cài đặt thông báo của Android."
                        )

                        OutlinedButton(
                            onClick = {
                                val intent =
                                    if (Build.VERSION.SDK_INT >= 26) {
                                        Intent(
                                            Settings.ACTION_APP_NOTIFICATION_SETTINGS
                                        ).putExtra(
                                            Settings.EXTRA_APP_PACKAGE,
                                            context.packageName
                                        )
                                    } else {
                                        appSettingsIntent()
                                    }

                                openIntent(intent)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                "Mở cài đặt thông báo",
                                color = Color(0xFF20D7FF)
                            )
                        }
                    }

                    "help" -> {
                        Text(
                            "GỬI YÊU CẦU SOS",
                            color = Color(0xFF20D7FF)
                        )

                        Text(
                            "Chọn tình huống, nhập số người cần hỗ trợ, " +
                                    "chọn mức nước và kiểm tra vị trí trước khi gửi."
                        )

                        Text(
                            "GỬI SOS QUA SMS",
                            color = Color(0xFF20D7FF)
                        )

                        Text(
                            "Khi ứng dụng chuyển sang SMS, hãy bấm Gửi " +
                                    "trong ứng dụng tin nhắn để gửi yêu cầu cứu hộ."
                        )

                        Text(
                            "KIỂM TRA KẾT QUẢ",
                            color = Color(0xFF20D7FF)
                        )

                        Text(
                            "Bật Internet rồi chọn Kiểm tra kết quả SOS " +
                                    "để biết hệ thống đã nhận yêu cầu hay chưa."
                        )

                        Text(
                            "VỊ TRÍ VÀ ĐIỂM TRÁNH TRÚ",
                            color = Color(0xFF20D7FF)
                        )

                        Text(
                            "Bật định vị và cấp quyền vị trí. " +
                                    "Trong mục Tránh trú, chọn Xem chi tiết " +
                                    "để xem thông tin từng địa điểm."
                        )

                        OutlinedButton(
                            onClick = {
                                openIntent(
                                    Intent(
                                        Intent.ACTION_DIAL,
                                        Uri.parse("tel:114")
                                    )
                                )
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                "Mở bàn phím gọi 114",
                                color = Color(0xFF20D7FF)
                            )
                        }
                    }

                    "about" -> {

                        Text(
                            "Hệ thống cảnh báo lũ và hỗ trợ cứu hộ."
                        )

                        Text(
                            "Các chức năng gồm xem cảnh báo và bản đồ ngập, " +
                                    "gửi yêu cầu SOS, theo dõi trạng thái cứu hộ " +
                                    "và tìm điểm tránh trú."
                        )

                        Text(
                            "Phiên bản: ${BuildConfig.VERSION_NAME}"
                        )
                    }
                }

                error?.let { message ->
                    Text(
                        message,
                        color = Color(0xFFFFB4AB)
                    )
                }
            }
        },

        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(
                    "Đóng",
                    color = Color(0xFF20D7FF)
                )
            }
        }
    )
}