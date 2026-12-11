package com.example.floodguard.ui.screens.rescue

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.floodguard.R
import com.example.floodguard.data.repository.RescueCatalogGps
import com.example.floodguard.data.repository.RescueCatalogLocation
import com.example.floodguard.data.repository.formatSafeRoadDistance
import kotlinx.coroutines.launch

private val CatalogBackground = Color(0xFF051424)
private val CatalogSurface = Color(0xFF122131)
private val CatalogText = Color(0xFFD4E4FA)
private val CatalogMuted = Color(0xFFBBC9CD)
private val CatalogCyan = Color(0xFF8AEBFF)
private val CatalogGreen = Color(0xFF45F797)
private val CatalogBorder = Color(0xFF2C3A4C)

private val CatalogFont = FontFamily(
    Font(R.font.rescue_be_vietnam_regular, FontWeight.Normal),
    Font(R.font.rescue_be_vietnam_bold, FontWeight.Bold)
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun RescueSafeLocationsScreen(
    viewModel: RescueSafeLocationViewModel,
    rescueLocation: RescueMapLocationController?,
    onOverview: () -> Unit,
    onFloodMap: () -> Unit,
    onSos: () -> Unit,
    onOpenDetail: (String) -> Unit
) {
    val state by viewModel.listState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var search by rememberSaveableCatalogSearch()

    LaunchedEffect(viewModel) {
        viewModel.onListScreenEntered()
    }

    val hasPermission =
        ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED ||
        ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

    val controllerState = rescueLocation?.state

    val fix = if (hasPermission) {
        controllerState?.fix ?: controllerState?.lastKnownFix
    } else {
        null
    }

    val gps = fix?.let {
        RescueCatalogGps(it.latitude, it.longitude)
    }?.takeIf { it.isValid() }

    val fromLastKnown =
        gps != null && controllerState?.fix == null

    LaunchedEffect(gps, fromLastKnown) {
        viewModel.onGpsChanged(gps, fromLastKnown)
    }

    val filtered = remember(state.locations, search) {
        val keyword = search.trim()

        if (keyword.isEmpty()) {
            state.locations
        } else {
            state.locations.filter {
                it.name.contains(keyword, ignoreCase = true) ||
                    it.address.contains(keyword, ignoreCase = true)
            }
        }
    }

    val sheetState = rememberBottomSheetScaffoldState()
    val scope = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current
    val sheetPeekHeight = 80.dp

    BackHandler(
        enabled = sheetState.bottomSheetState.targetValue ==
                SheetValue.Expanded
    ) {
        scope.launch {
            sheetState.bottomSheetState.partialExpand()
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = CatalogCyan,
            onPrimary = CatalogBackground,
            background = CatalogBackground,
            onBackground = CatalogText,
            surface = CatalogSurface,
            onSurface = CatalogText
        )
    ) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = CatalogBackground
        ) {
            Scaffold(
                modifier = Modifier.safeDrawingPadding(),
                containerColor = CatalogBackground,
                contentWindowInsets = WindowInsets(0, 0, 0, 0),
                topBar = {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.LocationOn,
                            contentDescription = null,
                            tint = CatalogGreen,
                            modifier = Modifier.size(25.dp)
                        )

                        Text(
                            text = "Điểm tránh trú",
                            color = CatalogText,
                            fontFamily = CatalogFont,
                            fontSize = 21.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                },
                bottomBar = {
                    RescueBottomBar(
                        selectedTab = RescueMainTab.SAFE_LOCATIONS,
                        onOverview = onOverview,
                        onMap = onFloodMap,
                        onSos = onSos,
                        onSafeLocations = {}
                    )
                }
            ) { padding ->
                BottomSheetScaffold(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .consumeWindowInsets(padding),
                    scaffoldState = sheetState,
                    sheetPeekHeight = sheetPeekHeight,
                    sheetDragHandle = null,
                    sheetContainerColor = CatalogBackground,
                    sheetContentColor = CatalogText,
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
                                        focusManager.clearFocus()
                                        scope.launch {
                                            if (
                                                sheetState.bottomSheetState
                                                    .targetValue ==
                                                SheetValue.Expanded
                                            ) {
                                                sheetState.bottomSheetState
                                                    .partialExpand()
                                            } else {
                                                sheetState.bottomSheetState
                                                    .expand()
                                            }
                                        }
                                    }
                                    .padding(
                                        horizontal = 16.dp,
                                        vertical = 8.dp
                                    ),
                                horizontalAlignment =
                                    Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .width(36.dp)
                                        .height(4.dp)
                                        .background(
                                            color = CatalogMuted,
                                            shape = RoundedCornerShape(2.dp)
                                        )
                                )

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .weight(1f),
                                    verticalAlignment =
                                        Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = when {
                                            !state.hasLoaded ->
                                                "Điểm tránh trú"

                                            search.isNotBlank() ->
                                                "Kết quả (${filtered.size}/" +
                                                        "${state.locations.size})"

                                            else ->
                                                "Điểm tránh trú " +
                                                        "(${state.locations.size})"
                                        },
                                        modifier = Modifier.weight(1f),
                                        fontFamily = CatalogFont,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 16.sp,
                                        color = CatalogText
                                    )

                                    IconButton(
                                        onClick = {
                                            focusManager.clearFocus()
                                            viewModel.refreshLocations()
                                        },
                                        enabled = !state.isLoading
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Refresh,
                                            contentDescription =
                                                "Làm mới danh sách",
                                            tint = if (state.isLoading) {
                                                CatalogMuted
                                            } else {
                                                CatalogCyan
                                            }
                                        )
                                    }

                                    Icon(
                                        imageVector = if (
                                            sheetState.bottomSheetState
                                                .targetValue ==
                                            SheetValue.Expanded
                                        ) {
                                            Icons.Default.KeyboardArrowDown
                                        } else {
                                            Icons.Default.KeyboardArrowUp
                                        },
                                        contentDescription =
                                            "Mở hoặc thu gọn danh sách",
                                        tint = CatalogMuted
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
                                verticalArrangement =
                                    Arrangement.spacedBy(12.dp)
                            ) {
                                if (state.isLoading) {
                                    item {
                                        LinearProgressIndicator(
                                            modifier = Modifier.fillMaxWidth(),
                                            color = CatalogCyan
                                        )
                                    }
                                }

                                if (gps == null) {
                                    item {
                                        CatalogNotice(
                                            "Chưa có GPS. " +
                                                    "Danh sách vẫn xem được."
                                        )
                                    }
                                }

                                state.errorMessage?.let { message ->
                                    item {
                                        CatalogNotice(
                                            if (state.hasLoaded) {
                                                "Chưa thể cập nhật: $message"
                                            } else {
                                                message
                                            }
                                        )
                                    }
                                }

                                if (
                                    state.isStale &&
                                    state.hasLoaded &&
                                    state.errorMessage == null
                                ) {
                                    item {
                                        CatalogNotice(
                                            "Đang cập nhật danh sách. " +
                                                    "Dữ liệu hiển thị là " +
                                                    "lần tải trước."
                                        )
                                    }
                                }

                                if (
                                    state.hasLoaded &&
                                    filtered.isEmpty()
                                ) {
                                    item {
                                        CatalogNotice(
                                            if (
                                                search.isNotBlank() &&
                                                state.locations.isNotEmpty()
                                            ) {
                                                "Không tìm thấy địa điểm " +
                                                        "phù hợp."
                                            } else {
                                                "Hiện chưa có điểm tránh " +
                                                        "trú được cung cấp."
                                            }
                                        )
                                    }
                                }

                                items(
                                    items = filtered,
                                    key = { it.id }
                                ) { location ->
                                    CatalogLocationCard(
                                        location = location,
                                        roadMeters = if (
                                            gps != null &&
                                            state.gps == gps &&
                                            !state.isStale
                                        ) {
                                            state.roadEstimates[location.id]
                                                ?.takeIf {
                                                    it.matches(location)
                                                }
                                                ?.meters
                                        } else {
                                            null
                                        },
                                        roadLoading = gps != null &&
                                                state.gps == gps &&
                                                (
                                                        state.isLoading ||
                                                                state.roadLoading
                                                        ),
                                        onClick = {
                                            focusManager.clearFocus()
                                            onOpenDetail(location.id)
                                        }
                                    )
                                }
                            }
                        }
                    }
                ) { _ ->
                    Box(
                        modifier = Modifier.fillMaxSize()
                    ) {
                        RescueSafeLocationsMap(
                            locations = filtered,
                            allLocations = state.locations,
                            userGps = gps,
                            gpsCenterRequestId =
                                controllerState?.centerRequestId ?: 0L,
                            onOpenDetail = { id ->
                                focusManager.clearFocus()
                                onOpenDetail(id)
                            },
                            onShowAll = {
                                search = ""
                                focusManager.clearFocus()
                            },
                            onRequestLocation = {
                                rescueLocation?.locate?.invoke()
                            },
                            modifier = Modifier.fillMaxSize(),
                            onMapTouchChanged = { touching ->
                                if (touching) {
                                    focusManager.clearFocus()
                                }
                            },
                            bottomInset = sheetPeekHeight,
                            canRequestLocation = rescueLocation != null
                        )

                        OutlinedTextField(
                            value = search,
                            onValueChange = { search = it },
                            placeholder = {
                                Text("Tìm theo tên hoặc địa chỉ")
                            },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Outlined.Search,
                                    contentDescription = null
                                )
                            },
                            trailingIcon = {
                                if (search.isNotEmpty()) {
                                    IconButton(
                                        onClick = { search = "" }
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Close,
                                            contentDescription = "Xóa tìm kiếm"
                                        )
                                    }
                                }
                            },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(
                                imeAction = ImeAction.Search
                            ),
                            keyboardActions = KeyboardActions(
                                onSearch = {
                                    focusManager.clearFocus()
                                    scope.launch {
                                        sheetState.bottomSheetState.expand()
                                    }
                                }
                            ),
                            modifier = Modifier
                                .align(Alignment.TopCenter)
                                .padding(
                                    start = 16.dp,
                                    end = 16.dp,
                                    top = 8.dp
                                )
                                .fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = CatalogSurface,
                                unfocusedContainerColor = CatalogSurface,
                                focusedTextColor = CatalogText,
                                unfocusedTextColor = CatalogText,
                                cursorColor = CatalogCyan
                            )
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun rememberSaveableCatalogSearch(): MutableState<String> =
    androidx.compose.runtime.saveable.rememberSaveable {
        mutableStateOf("")
    }

@Composable
private fun CatalogNotice(message: String) {
    Surface(
        color = CatalogSurface,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, CatalogBorder)
    ) {
        Text(
            text = message,
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            color = CatalogMuted,
            fontFamily = CatalogFont,
            fontSize = 13.sp
        )
    }
}

@Composable
private fun CatalogLocationCard(
    location: RescueCatalogLocation,
    roadMeters: Long?,
    roadLoading: Boolean,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = CatalogSurface
        ),
        border = BorderStroke(1.dp, CatalogBorder),
        shape = RoundedCornerShape(14.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = location.name,
                color = CatalogText,
                fontFamily = CatalogFont,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )

            Text(
                text = location.address,
                color = CatalogMuted,
                fontFamily = CatalogFont,
                fontSize = 13.sp
            )

            Text(
                text = catalogTypeLabel(location.type),
                color = CatalogGreen,
                fontFamily = CatalogFont,
                fontSize = 12.sp
            )

            Text(
                text = "Đường đi dự kiến: " +
                    if (roadLoading) {
                        "Đang tính..."
                    } else {
                        formatSafeRoadDistance(roadMeters)
                    },
                color = CatalogCyan,
                fontFamily = CatalogFont,
                fontSize = 13.sp
            )

            Text(
                text = "Nhấn để xem chi tiết",
                color = CatalogMuted,
                fontFamily = CatalogFont,
                fontSize = 12.sp
            )
        }
    }
}

internal fun catalogTypeLabel(type: String): String = when (type) {
    "shelter" -> "Điểm tránh trú"
    "school" -> "Trường học"
    "hospital" -> "Bệnh viện"
    "community_center" -> "Nhà sinh hoạt cộng đồng"
    else -> "Khác"
}
