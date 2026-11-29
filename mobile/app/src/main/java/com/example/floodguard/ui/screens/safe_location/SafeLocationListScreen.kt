package com.example.floodguard.ui.screens.safe_location

import android.location.Location
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.floodguard.core.location.rememberResidentMapPosition
import com.example.floodguard.domain.model.SafeLocation
import com.example.floodguard.ui.components.FloodGuardBottomBar
import com.example.floodguard.ui.components.SafeLocationCard
import com.example.floodguard.ui.navigation.AppRoutes
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val PageBackground = Color(0xFF081827)
private val SectionBackground = Color(0xFF15283B)
private val AccentCyan = Color(0xFF39D9E8)
private val MutedText = Color(0xFF9CAFC0)

@Composable
fun SafeLocationListScreen(
    onBack: () -> Unit = {},
    onMapClick: () -> Unit = {},
    onNotificationClick: () -> Unit = {},
    onProfileClick: () -> Unit = {},
    onViewDetail: (String) -> Unit = {},
    onDirections: (SafeLocation) -> Unit = {},
    onBottomNavigate: (String) -> Unit = {},
    viewModel: SafeLocationViewModel = viewModel()
) {
    val state = viewModel.uiState.collectAsState().value

    var visibleCount by rememberSaveable {
        mutableIntStateOf(4)
    }

    val sortedLocations = remember(state.locations) {
        state.locations.sortedWith(
            compareBy<SafeLocation> {
                it.distanceMeters == null
            }.thenBy {
                it.distanceMeters
            }.thenBy {
                it.id
            }
        )
    }

    val displayedLocations = sortedLocations.take(visibleCount)

    val sharedPosition = rememberResidentMapPosition()

    val gpsLocation = remember(sharedPosition.fix) {
        sharedPosition.fix?.toLocation()
    }

    var touchingMap by remember {
        mutableStateOf(false)
    }

    val gpsState = state.copy(
        currentAddress = gpsLocation?.let {
            "Vĩ độ: %.6f • Kinh độ: %.6f".format(
                Locale.US,
                it.latitude,
                it.longitude
            )
        } ?: "Chưa xác định vị trí",
        latitude = gpsLocation?.latitude,
        longitude = gpsLocation?.longitude,
        gpsAccuracyMeters = gpsLocation
            ?.takeIf { it.hasAccuracy() }
            ?.accuracy,
        lastUpdated = gpsLocation?.let {
            SimpleDateFormat(
                "dd/MM/yyyy HH:mm:ss",
                Locale.forLanguageTag("vi-VN")
            ).format(Date(it.time))
        }
    )

    Scaffold(
        containerColor = PageBackground,

        topBar = {
            SafeLocationHeader(
                onBack = onBack,
                onNotificationClick = onNotificationClick,
                onProfileClick = onProfileClick
            )
        },

        bottomBar = {
            FloodGuardBottomBar(
                currentRoute = AppRoutes.SAFE_LOCATION,
                onNavigate = onBottomNavigate
            )
        }
    ) { innerPadding ->

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(
                    state = rememberScrollState(),
                    enabled = !touchingMap
                )
                .padding(
                    start = 16.dp,
                    end = 16.dp,
                    top = 16.dp,
                    bottom = 28.dp
                ),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            GpsInformationCard(
                state = gpsState,
                isCurrent = sharedPosition.isCurrent
            )

            SafeLocationMap(
                locations = state.locations,
                isLoadingLocations = state.isLoading,
                locationError = state.errorMessage,
                gps = gpsLocation,
                onGpsChanged = viewModel::updateDeviceLocation,
                onViewDetail = onViewDetail,
                onMapTouchChanged = { touchingMap = it }
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "ĐỊA ĐIỂM TRÁNH TRÚ",
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp
                )

                IconButton(
                    onClick = viewModel::refresh,
                    enabled = !state.isLoading
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Tải lại danh sách",
                        tint = if (state.isLoading) {
                            MutedText
                        } else {
                            AccentCyan
                        }
                    )
                }
            }

            when {
                state.isLoading && state.locations.isEmpty() -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(30.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = AccentCyan
                        )
                    }
                }

                state.errorMessage != null -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = state.errorMessage
                                ?: "Không thể tải danh sách điểm tránh trú.",
                            color = Color(0xFFFF8585)
                        )

                        Button(
                            onClick = viewModel::refresh,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AccentCyan,
                                contentColor = PageBackground
                            )
                        ) {
                            Text("Thử lại")
                        }
                    }
                }

                state.locations.isEmpty() -> {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = "Chưa có điểm tránh trú",
                            color = MutedText
                        )

                        Button(
                            onClick = viewModel::refresh,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AccentCyan,
                                contentColor = PageBackground
                            )
                        ) {
                            Text("Tải lại danh sách")
                        }
                    }
                }
            }

            displayedLocations.forEach { location ->
                key(location.id) {
                    SafeLocationCard(
                        location = location,
                        onViewDetail = onViewDetail,
                        onDirections = onDirections
                    )
                }
            }

            if (displayedLocations.size < sortedLocations.size) {
                OutlinedButton(
                    onClick = {
                        visibleCount = (visibleCount + 4)
                            .coerceAtMost(sortedLocations.size)
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Xem thêm",
                        color = AccentCyan
                    )
                }
            }

            EmergencySupportCard()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SafeLocationHeader(
    onBack: () -> Unit,
    onNotificationClick: () -> Unit,
    onProfileClick: () -> Unit
) {
    TopAppBar(
        title = {
            Column {
                Text(
                    text = "Điểm Tránh Trú An Toàn",
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    maxLines = 1
                )
            }
        },
        navigationIcon = {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Quay lại"
                )
            }
        },
        actions = {

            IconButton(onClick = onProfileClick) {
                Icon(
                    imageVector = Icons.Default.Person,
                    contentDescription = "Hồ sơ",
                    tint = Color.White
                )
            }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = PageBackground,
            titleContentColor = Color.White,
            navigationIconContentColor = Color.White
        )
    )
}

@Composable
private fun GpsInformationCard(
    state: SafeLocationUiState,
    isCurrent: Boolean
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = SectionBackground
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.LocationOn,
                    contentDescription = null,
                    tint = AccentCyan
                )

                Text(
                    text = when {
                        state.latitude == null || state.longitude == null ->
                            "CHƯA CÓ VỊ TRÍ"

                        isCurrent -> "VỊ TRÍ HIỆN TẠI"

                        else -> "VỊ TRÍ GHI NHẬN GẦN NHẤT"
                    },
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = AccentCyan
                )
            }

            Text(
                text = state.currentAddress,
                color = Color.White,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium
            )

            Text(
                text = state.gpsAccuracyMeters?.let {
                    "Độ chính xác GPS: ${it.toInt()} m"
                } ?: "Chưa có dữ liệu GPS thực tế",
                color = MutedText,
                fontSize = 12.sp
            )

            state.lastUpdated?.let {
                Text(
                    text = "Ghi nhận: $it",
                    color = MutedText,
                    fontSize = 12.sp
                )
            }
        }
    }
}
@Composable
private fun EmergencySupportCard() {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = SectionBackground
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = "HỖ TRỢ KHẨN CẤP",
                color = AccentCyan,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp
            )

            Text(
                text = "112 — Tổng đài khẩn cấp",
                color = Color.White,
                fontSize = 14.sp
            )

            Text(
                text = "114 — Phòng cháy chữa cháy & cứu nạn",
                color = Color.White,
                fontSize = 14.sp
            )
        }
    }
}