package com.example.floodguard.ui.screens.rescue

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MyLocation
import com.example.floodguard.data.repository.RescueCatalogGps
import com.example.floodguard.data.repository.RescueCatalogLocation
import com.google.android.gms.maps.CameraUpdate
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.rememberCameraPositionState
import com.google.maps.android.compose.rememberUpdatedMarkerState
import com.google.maps.android.compose.MapProperties
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val ShelterMapSurface = Color(0xFF122131)
private val ShelterMapText = Color(0xFFD4E4FA)
private val ShelterMapCyan = Color(0xFF8AEBFF)

@Composable
internal fun RescueSafeLocationsMap(
    locations: List<RescueCatalogLocation>,
    allLocations: List<RescueCatalogLocation>,
    userGps: RescueCatalogGps?,
    gpsCenterRequestId: Long,
    onOpenDetail: (String) -> Unit,
    onShowAll: () -> Unit,
    onRequestLocation: () -> Unit,
    modifier: Modifier = Modifier,
    onMapTouchChanged: (Boolean) -> Unit = {}
) {
    val currentOnMapTouchChanged by rememberUpdatedState(onMapTouchChanged)
    val userPosition = userGps
        ?.takeIf { it.isValid() }
        ?.let { LatLng(it.latitude, it.longitude) }
    val context = LocalContext.current

    val hasLocationPermission =
        ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED ||
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED

    val canShowUserLocation =
        hasLocationPermission && userPosition != null

    val points = remember(locations) {
        locations.map {
            LatLng(it.latitude, it.longitude)
        }
    }
    val allPoints = remember(allLocations) {
        allLocations.map { LatLng(it.latitude, it.longitude) }
    }

    if (points.isEmpty() && allPoints.isEmpty() && userPosition == null) {
        Surface(
            modifier = modifier
                .fillMaxWidth()
                .height(320.dp),
            color = ShelterMapSurface,
            shape = RoundedCornerShape(14.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Text(
                    text = "Chưa có địa điểm hoặc vị trí để hiển thị trên bản đồ.",
                    color = ShelterMapText,
                    modifier = Modifier.padding(20.dp)
                )
            }
        }
        return
    }

    val initialPosition =
        points.firstOrNull()
            ?: allPoints.firstOrNull()
            ?: userPosition
            ?: LatLng(16.0544, 108.2022)

    val camera = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(
            initialPosition,
            12f
        )
    }

    val scope = rememberCoroutineScope()

    var mapLoaded by remember { mutableStateOf(false) }
    var timedOut by remember { mutableStateOf(false) }
    var initialBoundsApplied by remember { mutableStateOf(false) }
    var awaitingGpsResultFromId by remember { mutableStateOf<Long?>(null) }

    LaunchedEffect(mapLoaded) {
        if (!mapLoaded) {
            delay(15_000)
            timedOut = true
        } else {
            timedOut = false
        }
    }

    LaunchedEffect(mapLoaded, points.isNotEmpty()) {
        if (
            mapLoaded &&
            !initialBoundsApplied &&
            points.isNotEmpty()
        ) {
            initialBoundsApplied = true
            camera.animate(
                shelterCameraUpdate(points),
                durationMs = 450
            )
        }
    }

    LaunchedEffect(
        mapLoaded,
        userPosition,
        gpsCenterRequestId,
        awaitingGpsResultFromId
    ) {
        val requestStartedAfterId = awaitingGpsResultFromId
        if (
            mapLoaded &&
            requestStartedAfterId != null &&
            gpsCenterRequestId != 0L &&
            gpsCenterRequestId != requestStartedAfterId &&
            userPosition != null
        ) {
            camera.animate(
                CameraUpdateFactory.newLatLngZoom(userPosition, 15f),
                durationMs = 450
            )
            awaitingGpsResultFromId = null
        }
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(350.dp)
            .pointerInput(Unit) {
                try {
                    awaitPointerEventScope {
                        while (true) {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                            currentOnMapTouchChanged(event.changes.any { it.pressed })
                        }
                    }
                } finally {
                    currentOnMapTouchChanged(false)
                }
            }
    ) {
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = camera,
            properties = MapProperties(
                isMyLocationEnabled = canShowUserLocation
            ),
            uiSettings = MapUiSettings(
                zoomControlsEnabled = false,
                myLocationButtonEnabled = false
            ),
            onMapLoaded = {
                mapLoaded = true
            }
        ) {
            locations.forEach { location ->
                key(location.id) {
                    Marker(
                        state = rememberUpdatedMarkerState(
                            position = LatLng(
                                location.latitude,
                                location.longitude
                            )
                        ),
                        title = location.name,
                        snippet = location.address,
                        icon = BitmapDescriptorFactory.defaultMarker(
                            BitmapDescriptorFactory.HUE_GREEN
                        ),
                        onClick = {
                            onOpenDetail(location.id)
                            true
                        }
                    )
                }
            }
        }

        Surface(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(8.dp),
            color = Color(0xFFF1F5F5),
            shape = RoundedCornerShape(4.dp),
            shadowElevation = 2.dp
        ) {
            IconButton(
                modifier = Modifier.size(48.dp),
                onClick = {
                    initialBoundsApplied = true

                    // Chờ kết quả GPS mới rồi đưa camera về vị trí đó
                    awaitingGpsResultFromId = gpsCenterRequestId
                    onRequestLocation()
                }
            ) {
                Icon(
                    imageVector = Icons.Default.MyLocation,
                    contentDescription = "Vị trí của tôi",
                    tint = Color(0xFF546E7A)
                )
            }
        }

        Button(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(8.dp),
            onClick = {
                if (mapLoaded && allPoints.isNotEmpty()) {
                    initialBoundsApplied = true
                    awaitingGpsResultFromId = null
                    onShowAll()

                    scope.launch {
                        camera.animate(
                            shelterCameraUpdate(allPoints),
                            durationMs = 450
                        )
                    }
                }
            },
            enabled = mapLoaded && allPoints.isNotEmpty(),
            colors = ButtonDefaults.buttonColors(
                containerColor = ShelterMapSurface,
                contentColor = ShelterMapCyan
            ),
            contentPadding = PaddingValues(
                horizontal = 12.dp,
                vertical = 8.dp
            )
        ) {
            Text("Xem toàn bộ")
        }

        if (!mapLoaded) {
            Surface(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(12.dp),
                color = ShelterMapSurface,
                shape = RoundedCornerShape(10.dp)
            ) {
                Text(
                    text = if (timedOut) {
                        "Chưa tải được bản đồ. Bạn vẫn có thể xem danh sách."
                    } else {
                        "Đang tải bản đồ..."
                    },
                    color = ShelterMapText,
                    modifier = Modifier.padding(12.dp)
                )
            }
        }
    }
}

private fun shelterCameraUpdate(
    points: List<LatLng>
): CameraUpdate {
    val uniquePoints = points.distinctBy {
        it.latitude to it.longitude
    }

    return if (uniquePoints.size == 1) {
        CameraUpdateFactory.newLatLngZoom(
            uniquePoints.first(),
            14f
        )
    } else {
        val bounds = LatLngBounds.Builder().apply {
            uniquePoints.forEach { include(it) }
        }.build()

        CameraUpdateFactory.newLatLngBounds(
            bounds,
            70
        )
    }
}
