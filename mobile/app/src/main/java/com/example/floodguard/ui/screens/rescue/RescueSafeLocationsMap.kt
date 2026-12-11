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
import androidx.compose.ui.unit.Dp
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
    onMapTouchChanged: (Boolean) -> Unit = {},
    bottomInset: Dp = 0.dp,
    canRequestLocation: Boolean = true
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
            .fillMaxSize()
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
            contentPadding = PaddingValues(
                top = 80.dp,
                bottom = bottomInset + 84.dp
            ),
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

        Row(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = bottomInset + 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(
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
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = ShelterMapSurface.copy(alpha = 0.95f),
                    contentColor = ShelterMapCyan
                )
            ) {
                Text("Xem toàn bộ")
            }

            OutlinedButton(
                onClick = {
                    initialBoundsApplied = true
                    awaitingGpsResultFromId = gpsCenterRequestId
                    onRequestLocation()
                },
                enabled = mapLoaded && canRequestLocation,
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = ShelterMapSurface.copy(alpha = 0.95f),
                    contentColor = ShelterMapCyan
                )
            ) {
                Text("Vị trí của tôi")
            }
        }

        if (!mapLoaded) {
            Surface(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(
                        start = 16.dp,
                        end = 16.dp,
                        top = 84.dp
                    ),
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
