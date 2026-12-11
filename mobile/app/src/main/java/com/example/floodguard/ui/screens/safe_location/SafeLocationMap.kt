package com.example.floodguard.ui.screens.safe_location

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.location.Location
import android.os.SystemClock
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.background
import androidx.compose.material3.*
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.runtime.*
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.Alignment
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.floodguard.domain.model.SafeLocation
import com.example.floodguard.core.location.rememberResidentMapPosition
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.android.gms.tasks.CancellationTokenSource
import com.google.maps.android.compose.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import kotlin.time.Duration.Companion.milliseconds

@SuppressLint("MissingPermission")
@Composable
fun SafeLocationMap(
    locations: List<SafeLocation>,
    isLoadingLocations: Boolean,
    locationError: String?,
    gps: Location?,
    onGpsChanged: (Location?) -> Unit,
    onViewDetail: (String) -> Unit,
    onMapTouchChanged: (Boolean) -> Unit,
    bottomInset: Dp = 0.dp
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val currentGpsCallback by rememberUpdatedState(onGpsChanged)
    val currentTouchCallback by rememberUpdatedState(onMapTouchChanged)

    val sharedPosition = rememberResidentMapPosition()

    var showUserLocation by rememberSaveable {
        mutableStateOf(true)
    }

    val canShowUserLocation =
        showUserLocation &&
                sharedPosition.ready &&
                sharedPosition.hasPermission &&
                sharedPosition.gpsEnabled

    val latestSharedPosition by rememberUpdatedState(sharedPosition)

    LaunchedEffect(
        sharedPosition.ready,
        sharedPosition.fix,
        sharedPosition.hasPermission,
        showUserLocation
    ) {
        if (sharedPosition.ready) {
            currentGpsCallback(sharedPosition.fix?.toLocation())
        }
    }

    val locationClient = remember(context) {
        LocationServices.getFusedLocationProviderClient(context)
    }

    var gpsMessage by remember {
        mutableStateOf("Đang kiểm tra quyền vị trí…")
    }
    var locating by remember { mutableStateOf(false) }
    var requestNumber by remember { mutableIntStateOf(0) }
    var mapLoaded by remember { mutableStateOf(false) }
    var didSetInitialCamera by rememberSaveable { mutableStateOf(false) }
    var hasCenteredOnSharedPosition by remember { mutableStateOf(false) }
    var requestedCameraTarget by remember { mutableStateOf<LatLng?>(null) }

    fun hasLocationPermission(): Boolean {
        return listOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ).any {
            ContextCompat.checkSelfPermission(
                context,
                it
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        if (grants.values.any { it }) {
            requestNumber++
        } else {
            gpsMessage = "Chưa được cấp quyền vị trí. Vẫn có thể xem điểm tránh trú."
            currentGpsCallback(null)
        }
    }

    fun requestLocation() {
        if (hasLocationPermission()) {
            requestNumber++
        } else {
            permissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }
    }

    fun centerOnUser() {
        sharedPosition.fix?.let { fix ->
            requestedCameraTarget = LatLng(
                fix.latitude,
                fix.longitude
            )
        }

        if (
            !sharedPosition.hasPermission ||
            sharedPosition.gpsEnabled
        ) {
            requestLocation()
        }
    }

    val lifecycleOwner = LocalLifecycleOwner.current

    var isScreenActive by remember(lifecycleOwner) {
        mutableStateOf(
            lifecycleOwner.lifecycle.currentState
                .isAtLeast(Lifecycle.State.RESUMED)
        )
    }

    DisposableEffect(lifecycleOwner, context) {
        val observer = LifecycleEventObserver { _, _ ->
            isScreenActive =
                lifecycleOwner.lifecycle.currentState
                    .isAtLeast(Lifecycle.State.RESUMED)

            if (isScreenActive && !hasLocationPermission()) {
                requestNumber = 0
                currentGpsCallback(null)
                gpsMessage = "Chưa được cấp quyền vị trí."
            }
        }

        lifecycleOwner.lifecycle.addObserver(observer)

        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    LaunchedEffect(Unit) {
        if (!hasLocationPermission()) {
            requestLocation()
        }
    }

    fun showLocationFailure(message: String) {
        if (!hasLocationPermission()) {
            currentGpsCallback(null)
            gpsMessage = "Chưa có quyền truy cập vị trí."
        } else {
            gpsMessage = if (gps != null) "Theo vị trí lần cuối" else message
        }
    }

    LaunchedEffect(
        requestNumber,
        sharedPosition.ready,
        sharedPosition.hasPermission,
        sharedPosition.gpsEnabled,
        isScreenActive
    ) {
        if (!isScreenActive || !sharedPosition.ready) {
            return@LaunchedEffect
        }

        if (!sharedPosition.hasPermission) {
            currentGpsCallback(null)
            gpsMessage = "Chưa được cấp quyền vị trí."
            return@LaunchedEffect
        }

        if (!sharedPosition.gpsEnabled) {
            gpsMessage = sharedPosition.message
            return@LaunchedEffect
        }

        locating = true
        gpsMessage = "Đang lấy vị trí GPS…"

        val cancellation = CancellationTokenSource()

        try {
            val result = withTimeout(30_000.milliseconds) {
                locationClient.getCurrentLocation(
                    Priority.PRIORITY_HIGH_ACCURACY,
                    cancellation.token
                ).await()
            }

            val ageNanos = result?.let {
                SystemClock.elapsedRealtimeNanos() -
                        it.elapsedRealtimeNanos
            }

            val valid = result != null &&
                    result.latitude.isFinite() &&
                    result.longitude.isFinite() &&
                    result.latitude in -90.0..90.0 &&
                    result.longitude in -180.0..180.0 &&
                    ageNanos != null &&
                    ageNanos in 0L..60_000_000_000L

            if (valid && hasLocationPermission()) {
                val accepted = result?.let {
                    latestSharedPosition.publish(it)
                } == true

                requestedCameraTarget = if (accepted) {
                    result?.let {
                        LatLng(it.latitude, it.longitude)
                    }
                } else {
                    latestSharedPosition.fix?.let {
                        LatLng(it.latitude, it.longitude)
                    }
                }

                gpsMessage = if (accepted) {
                    "Đã cập nhật vị trí."
                } else {
                    latestSharedPosition.message
                }
            } else {
                showLocationFailure(
                    "Chưa lấy được vị trí mới. Vui lòng thử lại."
                )
            }

        } catch (_: TimeoutCancellationException) {
            showLocationFailure("Lấy GPS quá thời gian. Vui lòng thử lại.")
        } catch (error: CancellationException) {
            throw error
        } catch (_: SecurityException) {
            currentGpsCallback(null)
            gpsMessage = "Chưa có quyền truy cập vị trí."
        } catch (_: Exception) {
            showLocationFailure("Không thể lấy vị trí. Kiểm tra GPS và thử lại.")
        } finally {
            cancellation.cancel()
            locating = false
        }
    }

    val validLocations = locations.filter {
        it.latitude.isFinite() &&
                it.longitude.isFinite() &&
                it.latitude in -90.0..90.0 &&
                it.longitude in -180.0..180.0
    }

    val shelterPositions = validLocations.map {
        LatLng(it.latitude, it.longitude)
    }

    val userPosition = sharedPosition.fix?.let {
        LatLng(it.latitude, it.longitude)
    }

    val camera = rememberCameraPositionState {

        position = CameraPosition.fromLatLngZoom(
            LatLng(16.0, 106.0),
            5f
        )
    }

    LaunchedEffect(
        mapLoaded,
        sharedPosition.fix,
        sharedPosition.hasPermission
    ) {
        if (
            !mapLoaded ||
            !showUserLocation ||
            !sharedPosition.hasPermission ||
            hasCenteredOnSharedPosition
        ) {
            return@LaunchedEffect
        }

        val fix = sharedPosition.fix ?: return@LaunchedEffect

        hasCenteredOnSharedPosition = true
        didSetInitialCamera = true

        camera.move(
            CameraUpdateFactory.newLatLngZoom(
                LatLng(fix.latitude, fix.longitude),
                16f
            )
        )
    }

    fun showAll() {
        val positions = shelterPositions
        if (positions.isEmpty()) return

        scope.launch {
            val distinct = positions.distinct()
            if (distinct.size == 1) {
                camera.animate(
                    CameraUpdateFactory.newLatLngZoom(
                        distinct.single(),
                        14f
                    )
                )
            } else {
                val bounds = LatLngBounds.Builder()
                distinct.forEach { bounds.include(it) }

                camera.animate(
                    CameraUpdateFactory.newLatLngBounds(
                        bounds.build(),
                        64
                    )
                )
            }
        }
    }

    LaunchedEffect(
        mapLoaded,
        requestedCameraTarget,
        showUserLocation
    ) {
        if (!showUserLocation) {
            requestedCameraTarget = null
            return@LaunchedEffect
        }

        val target = requestedCameraTarget ?: return@LaunchedEffect

        if (!mapLoaded || !hasLocationPermission()) {
            return@LaunchedEffect
        }

        hasCenteredOnSharedPosition = true
        didSetInitialCamera = true

        camera.animate(
            update = CameraUpdateFactory.newLatLngZoom(target, 16f),
            durationMs = 900
        )

        requestedCameraTarget = null
    }

    LaunchedEffect(mapLoaded, shelterPositions.isNotEmpty()) {
        if (!mapLoaded || didSetInitialCamera || shelterPositions.isEmpty()) {
            return@LaunchedEffect
        }

        didSetInitialCamera = true
        if (gps == null && requestedCameraTarget == null) {
            showAll()
        }
    }

    Box(
        modifier = Modifier.fillMaxSize()
    ) {
        Box(
            modifier = Modifier.fillMaxSize()
        ) {
            GoogleMap(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(Unit) {
                        awaitEachGesture {
                            awaitFirstDown(
                                requireUnconsumed = false,
                                pass = PointerEventPass.Initial
                            )
                            currentTouchCallback(true)

                            try {
                                do {
                                    val event = awaitPointerEvent(
                                        pass = PointerEventPass.Initial
                                    )
                                } while (event.changes.any { it.pressed })
                            } finally {
                                currentTouchCallback(false)
                            }
                        }
                    },

                contentPadding = PaddingValues(
                    bottom = bottomInset + 84.dp
                ),

                cameraPositionState = camera,

                properties = MapProperties(
                    isMyLocationEnabled = canShowUserLocation
                ),

                uiSettings = MapUiSettings(
                    myLocationButtonEnabled = true,
                    zoomControlsEnabled = true
                ),

                onMyLocationButtonClick = {
                    centerOnUser()
                    true
                },

                onMapLoaded = { mapLoaded = true }
            ) {
                userPosition
                    ?.takeIf {
                        showUserLocation &&
                                sharedPosition.hasPermission &&
                                !sharedPosition.gpsEnabled
                    }
                    ?.let { position ->
                        Marker(
                            state = rememberUpdatedMarkerState(position),
                            title = if (sharedPosition.isCurrent) {
                                "Vị trí hiện tại"
                            } else {
                                "Vị trí ghi nhận gần nhất"
                            },
                            snippet = sharedPosition.fix?.let { fix ->
                                val time = java.text.SimpleDateFormat(
                                    "HH:mm dd/MM/yyyy",
                                    java.util.Locale.forLanguageTag("vi-VN")
                                ).format(java.util.Date(fix.timeMillis))

                                "Ghi nhận lúc $time"
                            },
                            icon = BitmapDescriptorFactory.defaultMarker(
                                BitmapDescriptorFactory.HUE_ORANGE
                            )
                        )
                    }

                validLocations.forEach { location ->
                    key(location.id) {
                        Marker(
                            state = rememberUpdatedMarkerState(
                                LatLng(
                                    location.latitude,
                                    location.longitude
                                )
                            ),
                            title = location.name,
                            icon = BitmapDescriptorFactory.defaultMarker(
                                BitmapDescriptorFactory.HUE_GREEN
                            ),
                            onClick = {
                                onViewDetail(location.id)
                                true
                            }
                        )
                    }
                }
            }

            if (showUserLocation && !canShowUserLocation) {
                IconButton(
                    modifier = Modifier
                        .align(androidx.compose.ui.Alignment.TopEnd)
                        .padding(12.dp)
                        .size(48.dp),
                    onClick = { centerOnUser() }
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .shadow(2.dp, RoundedCornerShape(2.dp))
                            .background(
                                Color.White,
                                RoundedCornerShape(2.dp)
                            ),
                        contentAlignment = androidx.compose.ui.Alignment.Center
                    ) {
                        Icon(
                            imageVector =
                                androidx.compose.material.icons.Icons.Default.MyLocation,
                            contentDescription = "Đến vị trí của tôi",
                            tint = Color(0xFF5F6368),
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = bottomInset + 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(
                onClick = { showAll() },
                enabled = mapLoaded && shelterPositions.isNotEmpty(),
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = Color(0xE6081827),
                    contentColor = Color.White
                )
            ) {
                Text("Xem toàn bộ")
            }

            OutlinedButton(
                onClick = {
                    showUserLocation = !showUserLocation
                },
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = Color(0xE6081827),
                    contentColor = Color.White
                )
            ) {
                Text(
                    text = "Vị trí của tôi",
                    color = if (showUserLocation) {
                        Color(0xFF39D9E8)
                    } else {
                        Color(0xFF9CAFC0)
                    }
                )
            }
        }

        val mapMessage = when {
            isLoadingLocations -> "Đang tải điểm tránh trú…"
            locationError != null -> locationError
            validLocations.isEmpty() -> "Chưa có điểm tránh trú."
            else -> null
        }

        mapMessage?.let { message ->
            Text(
                text = message,
                color = Color.White,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(
                        start = 12.dp,
                        end = 72.dp,
                        top = 12.dp
                    )
                    .background(
                        color = Color(0xE6081827),
                        shape = RoundedCornerShape(8.dp)
                    )
                    .padding(10.dp)
            )
        }
    }
}