package com.example.floodguard.ui.screens.safe_location

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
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
import com.example.floodguard.ui.components.ResidentTopBar
import com.example.floodguard.ui.components.SafeLocationCard
import com.example.floodguard.ui.navigation.AppRoutes
import com.example.floodguard.ui.theme.StatusBarAppearance
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.launch

private val PageBackground = Color(0xFF081827)
private val SectionBackground = Color(0xFF15283B)
private val AccentCyan = Color(0xFF39D9E8)
private val MutedText = Color(0xFF9CAFC0)

@OptIn(ExperimentalMaterial3Api::class)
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
    StatusBarAppearance(darkIcons = false)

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

    val sheetState = rememberBottomSheetScaffoldState()
    val scope = rememberCoroutineScope()
    val sheetPeekHeight = 80.dp

    BackHandler(
        enabled = sheetState.bottomSheetState.targetValue ==
                SheetValue.Expanded
    ) {
        scope.launch {
            sheetState.bottomSheetState.partialExpand()
        }
    }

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
        BottomSheetScaffold(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .consumeWindowInsets(innerPadding),
            scaffoldState = sheetState,
            sheetPeekHeight = sheetPeekHeight,
            sheetDragHandle = null,
            sheetContainerColor = PageBackground,
            sheetContentColor = Color.White,
            sheetShape = RoundedCornerShape(
                topStart = 24.dp,
                topEnd = 24.dp
            ),
            sheetContent = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .fillMaxHeight(0.85f)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(sheetPeekHeight)
                            .clickable {
                                scope.launch {
                                    if (
                                        sheetState.bottomSheetState
                                            .targetValue == SheetValue.Expanded
                                    ) {
                                        sheetState.bottomSheetState
                                            .partialExpand()
                                    } else {
                                        sheetState.bottomSheetState.expand()
                                    }
                                }
                            }
                            .padding(
                                horizontal = 16.dp,
                                vertical = 8.dp
                            ),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier
                                .width(36.dp)
                                .height(4.dp)
                                .background(
                                    color = MutedText,
                                    shape = RoundedCornerShape(2.dp)
                                )
                        )

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Địa điểm tránh trú " +
                                        "(${sortedLocations.size})",
                                modifier = Modifier.weight(1f),
                                fontSize = 16.sp,
                                fontWeight = FontWeight.SemiBold
                            )

                            Icon(
                                imageVector = if (
                                    sheetState.bottomSheetState
                                        .targetValue == SheetValue.Expanded
                                ) {
                                    Icons.Default.KeyboardArrowDown
                                } else {
                                    Icons.Default.KeyboardArrowUp
                                },
                                contentDescription = if (
                                    sheetState.bottomSheetState
                                        .targetValue == SheetValue.Expanded
                                ) {
                                    "Thu gọn danh sách"
                                } else {
                                    "Mở danh sách"
                                },
                                tint = MutedText
                            )
                        }
                    }

                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        contentPadding = PaddingValues(
                            start = 16.dp,
                            end = 16.dp,
                            bottom = 24.dp
                        ),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        item {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                TextButton(
                                    onClick = viewModel::refresh,
                                    enabled = !state.isLoading
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Refresh,
                                        contentDescription = null,
                                        tint = AccentCyan
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text("Làm mới", color = AccentCyan)
                                }
                            }
                        }

                        if (state.isLoading && state.locations.isEmpty()) {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(24.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(
                                        color = AccentCyan
                                    )
                                }
                            }
                        }

                        state.errorMessage?.let { message ->
                            item {
                                Text(
                                    text = message,
                                    color = Color(0xFFFF8585)
                                )
                            }
                        }

                        if (
                            !state.isLoading &&
                            state.errorMessage == null &&
                            state.locations.isEmpty()
                        ) {
                            item {
                                Text(
                                    text = "Chưa có điểm tránh trú",
                                    color = MutedText
                                )
                            }
                        }

                        items(
                            items = displayedLocations,
                            key = { it.id }
                        ) { location ->
                            SafeLocationCard(
                                location = location,
                                onViewDetail = onViewDetail,
                                onDirections = onDirections
                            )
                        }

                        if (
                            displayedLocations.size < sortedLocations.size
                        ) {
                            item {
                                OutlinedButton(
                                    onClick = {
                                        visibleCount = (visibleCount + 4)
                                            .coerceAtMost(
                                                sortedLocations.size
                                            )
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = "Xem thêm",
                                        color = AccentCyan
                                    )
                                }
                            }
                        }

                        item {
                            EmergencySupportCard()
                        }
                    }
                }
            }
        ) { _ ->
            SafeLocationMap(
                locations = state.locations,
                isLoadingLocations = state.isLoading,
                locationError = state.errorMessage,
                gps = gpsLocation,
                onGpsChanged = viewModel::updateDeviceLocation,
                onViewDetail = onViewDetail,
                onMapTouchChanged = {},
                bottomInset = sheetPeekHeight
            )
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
    ResidentTopBar(
        title = "Điểm tránh trú an toàn",
        onBack = onBack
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