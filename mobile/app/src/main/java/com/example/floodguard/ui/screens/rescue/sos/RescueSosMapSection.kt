package com.example.floodguard.ui.screens.rescue.sos

import android.content.pm.PackageManager
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.rememberCameraPositionState
import com.google.maps.android.compose.rememberUpdatedMarkerState
import kotlinx.coroutines.CancellationException

@Composable
internal fun RescueSosMapSection(
    items: List<RescueSos>,
    filter: SosFilter,
    loading: Boolean,
    onRefresh: () -> Unit,
    onOpen: (String) -> Unit
) {
    val pins = items.mapNotNull { sos ->
        val point = sos.location?.takeIf { it.isValid() } ?: return@mapNotNull null
        sos to LatLng(point.latitude!!, point.longitude!!)
    }

    val context = LocalContext.current
    val hasMapsKey = remember(context) {
        runCatching {
            val appInfo = context.packageManager.getApplicationInfo(
                context.packageName,
                PackageManager.GET_META_DATA
            )
            val key =
                appInfo.metaData?.getString("com.google.android.geo.API_KEY")?.trim().orEmpty()
            key.isNotEmpty() && !key.contains("YOUR_", ignoreCase = true) &&
                    !key.contains("DEFAULT_API_KEY", ignoreCase = true) && !key.contains("\${")
        }.getOrDefault(false)
    }
    val initial = pins.firstOrNull()?.second
        ?: LatLng(16.0544, 108.2022)

    val camera = rememberCameraPositionState {
        position = CameraPosition.fromLatLngZoom(initial, 12f)
    }

    var loaded by remember {
        mutableStateOf(false)
    }

    var size by remember {
        mutableStateOf(IntSize.Zero)
    }

    var fitRequest by remember {
        mutableStateOf(0)
    }

    var fitted by remember(filter, size) {
        mutableStateOf(false)
    }

    val coordinates = pins.map { it.second }.distinct()

    val inset = with(LocalDensity.current) {
        44.dp.roundToPx()
    }

    // Tự động căn bản đồ khi mở màn hình hoặc đổi bộ lọc
    LaunchedEffect(
        loaded,
        size,
        filter,
        coordinates.isNotEmpty(),
        fitRequest
    ) {
        if (
            !loaded ||
            fitted ||
            coordinates.isEmpty() ||
            size.width <= 0 ||
            size.height <= 0
        ) {
            return@LaunchedEffect
        }

        if (coordinates.size == 1) {
            camera.position =
                CameraPosition.fromLatLngZoom(
                    coordinates.first(),
                    15f
                )
        } else {
            val bounds = LatLngBounds.builder().apply {
                coordinates.forEach { include(it) }
            }.build()

            val margin = minOf(
                inset,
                minOf(size.width, size.height) / 4
            )

            try {
                camera.move(
                    CameraUpdateFactory.newLatLngBounds(
                        bounds,
                        margin
                    )
                )
            } catch (error: CancellationException) {
                throw error
            } catch (_: IllegalStateException) {
                camera.position =
                    CameraPosition.fromLatLngZoom(
                        coordinates.first(),
                        12f
                    )
            }
        }

        fitted = true
    }

    // Khung bản đồ toàn màn hình
    Box(
        modifier = Modifier.fillMaxSize()
    ) {

        if (hasMapsKey) {
            GoogleMap(
                modifier = Modifier
                    .fillMaxSize()
                    .onSizeChanged { size = it },

                contentPadding = PaddingValues(
                    bottom = 84.dp
                ),

                cameraPositionState = camera,

                properties = MapProperties(
                    isMyLocationEnabled = false
                ),

                uiSettings = MapUiSettings(
                    myLocationButtonEnabled = false,
                    mapToolbarEnabled = false,
                    zoomControlsEnabled = true
                ),

                onMapLoaded = {
                    loaded = true
                }
            ) {

                // Hiển thị các ghim SOS
                pins.forEach { (sos, coordinate) ->

                    Marker(
                        state = rememberUpdatedMarkerState(
                            position = coordinate
                        ),

                        title = "SOS ${sos.id}",

                        snippet = "Bấm để xem chi tiết",

                        icon = BitmapDescriptorFactory.defaultMarker(
                            if (filter == SosFilter.ACTIVE)
                                BitmapDescriptorFactory.HUE_ORANGE
                            else
                                BitmapDescriptorFactory.HUE_GREEN
                        ),

                        onClick = {
                            onOpen(sos.id)
                            true
                        }
                    )
                }
            }
        }

        // Thông báo trạng thái bản đồ
        val message = when {
            !hasMapsKey ->
                "Chưa cấu hình Google Maps."

            pins.isEmpty() && loading ->
                "Đang tải vị trí SOS…"

            items.isEmpty() ->
                "Chưa có yêu cầu SOS."

            pins.isEmpty() ->
                "Chưa có SOS có tọa độ hợp lệ."

            pins.size < items.size ->
                "Có vị trí: ${pins.size}/${items.size} yêu cầu"

            else -> null
        }

        if (message != null) {
            Surface(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(16.dp),

                shape = CircleShape,

                color = Color(0xEB071827)
            ) {
                Text(
                    text = message,

                    modifier = Modifier.padding(
                        horizontal = 16.dp,
                        vertical = 12.dp
                    ),

                    color = Color.White
                )
            }
        }

        // Hai nút nổi phía dưới bản đồ
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(
                    start = 16.dp,
                    end = 16.dp,
                    bottom = 12.dp
                ),

            horizontalArrangement = Arrangement.spacedBy(10.dp),

            verticalAlignment = Alignment.CenterVertically
        ) {

            // Nút Xem toàn bộ bên trái
            TextButton(
                onClick = {
                    fitted = false
                    fitRequest++
                },

                enabled = loaded && pins.isNotEmpty(),

                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),

                shape = CircleShape,

                colors = ButtonDefaults.textButtonColors(
                    containerColor = Color(0xEB071827),
                    contentColor = Color.White,
                    disabledContainerColor = Color(0xCC071827),
                    disabledContentColor = Color.LightGray
                )
            ) {
                Text(
                    text = "Xem toàn bộ"
                )
            }

            // Nút Làm mới bên phải
            TextButton(
                onClick = onRefresh,

                enabled = !loading,

                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp),

                shape = CircleShape,

                colors = ButtonDefaults.textButtonColors(
                    containerColor = Color(0xEB071827),
                    contentColor = Color(0xFF4DD0E1),
                    disabledContainerColor = Color(0xCC071827),
                    disabledContentColor = Color.LightGray
                )
            ) {
                if (loading) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        color = Color(0xFF4DD0E1),
                        strokeWidth = 2.dp
                    )
                } else {
                    Text(
                        text = "Làm mới"
                    )
                }
            }
        }
    }
}
