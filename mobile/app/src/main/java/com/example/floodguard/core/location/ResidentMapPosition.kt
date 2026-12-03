package com.example.floodguard.core.location

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.SystemClock
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import com.example.floodguard.data.local.SessionManager
import com.google.android.gms.location.LocationServices
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

internal data class ResidentMapFix(
    val latitude: Double,
    val longitude: Double,
    val timeMillis: Long,
    val elapsedNanos: Long,
    val accuracyMeters: Float?
) {
    fun isRecent(nowNanos: Long, nowMillis: Long): Boolean =
        nowNanos - elapsedNanos in 0L..15_000_000_000L &&
                nowMillis - timeMillis in 0L..15_000L

    fun toLocation(): Location =
        Location("resident-map").also {
            it.latitude = latitude
            it.longitude = longitude
            it.time = timeMillis
            it.elapsedRealtimeNanos = elapsedNanos
            accuracyMeters?.let { accuracy ->
                it.accuracy = accuracy
            }
        }
}

internal data class ResidentMapPositionRecord(
    val owner: String? = null,
    val fix: ResidentMapFix? = null
)

internal class ResidentMapPositionMemory {
    private val mutableState = MutableStateFlow(
        ResidentMapPositionRecord()
    )

    val state = mutableState.asStateFlow()

    @Synchronized
    fun activate(owner: String) {
        if (mutableState.value.owner != owner) {
            mutableState.value = ResidentMapPositionRecord(owner)
        }
    }

    @Synchronized
    fun clear(owner: String) {
        if (mutableState.value.owner == owner) {
            mutableState.value = ResidentMapPositionRecord(owner)
        }
    }

    @Synchronized
    fun record(
        owner: String,
        fix: ResidentMapFix,
        nowNanos: Long,
        nowMillis: Long
    ): Boolean {
        val current = mutableState.value

        if (current.owner != owner) return false

        if (
            !fix.latitude.isFinite() ||
            !fix.longitude.isFinite() ||
            fix.latitude !in -90.0..90.0 ||
            fix.longitude !in -180.0..180.0 ||
            fix.timeMillis <= 0L ||
            fix.timeMillis > nowMillis ||
            fix.elapsedNanos <= 0L ||
            fix.elapsedNanos > nowNanos
        ) {
            return false
        }

        if (
            current.fix?.let {
                fix.elapsedNanos <= it.elapsedNanos
            } == true
        ) {
            return false
        }

        mutableState.value = ResidentMapPositionRecord(owner, fix)
        return true
    }
}

private val positionMemory = ResidentMapPositionMemory()

internal data class ResidentMapPositionUi(
    val ready: Boolean,
    val fix: ResidentMapFix?,
    val hasPermission: Boolean,
    val gpsEnabled: Boolean,
    val isCurrent: Boolean,
    val publish: (Location) -> Boolean
) {
    val message: String
        get() = when {
            !hasPermission ->
                "Chưa được cấp quyền vị trí."

            !gpsEnabled && fix != null ->
                "GPS đang tắt · Hiển thị vị trí ghi nhận gần nhất"

            !gpsEnabled ->
                "GPS đang tắt. Chưa có vị trí được ghi nhận."

            fix == null ->
                "Đang xác định vị trí…"

            !isCurrent ->
                "Hiển thị vị trí ghi nhận gần nhất"

            else ->
                "Đã cập nhật vị trí."
        }
}

private fun locationPermissionGranted(context: Context): Boolean =
    ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.ACCESS_FINE_LOCATION
    ) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED

private fun locationEnabled(context: Context): Boolean =
    context.getSystemService(LocationManager::class.java)?.let {
        LocationManagerCompat.isLocationEnabled(it)
    } == true

private fun Location.toResidentMapFix() = ResidentMapFix(
    latitude = latitude,
    longitude = longitude,
    timeMillis = time,
    elapsedNanos = elapsedRealtimeNanos,
    accuracyMeters = if (hasAccuracy()) accuracy else null
)

@Composable
internal fun rememberResidentMapPosition(): ResidentMapPositionUi {
    val context = LocalContext.current.applicationContext
    val lifecycleOwner = LocalLifecycleOwner.current

    val sessionManager = remember(context) {
        SessionManager(context)
    }
    val sessionFlow = remember(sessionManager) {
        sessionManager.authenticatedSessionFlow
    }
    val session by sessionFlow.collectAsStateWithLifecycle(
        initialValue = null
    )

    val owner = session?.takeIf {
        it.user.role == "resident" && !it.user.id.isNullOrBlank()
    }?.let {
        "${it.generation}:${it.registrationId}:${it.user.id}"
    }

    val saved by positionMemory.state.collectAsStateWithLifecycle()

    var clock by remember {
        mutableLongStateOf(SystemClock.elapsedRealtimeNanos())
    }

    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(
            Lifecycle.State.STARTED
        ) {
            while (isActive) {
                clock = SystemClock.elapsedRealtimeNanos()
                delay(500.milliseconds)
            }
        }
    }

    val nowNanos = clock
    val permission = locationPermissionGranted(context)

    var enabled by remember(context) {
        mutableStateOf(locationEnabled(context))
    }

    DisposableEffect(context, lifecycleOwner) {
        fun updateLocationEnabled() {
            enabled = locationEnabled(context)
        }

        val receiver = object : BroadcastReceiver() {
            override fun onReceive(
                receiverContext: Context?,
                intent: Intent?
            ) {
                updateLocationEnabled()
            }
        }

        val filter = IntentFilter().apply {
            addAction(LocationManager.MODE_CHANGED_ACTION)
            addAction(LocationManager.PROVIDERS_CHANGED_ACTION)
        }

        val observer = LifecycleEventObserver { _, event ->
            if (
                event == Lifecycle.Event.ON_START ||
                event == Lifecycle.Event.ON_RESUME
            ) {
                updateLocationEnabled()
            }
        }

        ContextCompat.registerReceiver(
            context,
            receiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        lifecycleOwner.lifecycle.addObserver(observer)
        updateLocationEnabled()

        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            context.unregisterReceiver(receiver)
        }
    }

    LaunchedEffect(owner, permission) {
        if (owner != null) {
            positionMemory.activate(owner)

            if (!permission) {
                positionMemory.clear(owner)
            }
        }
    }

    val ready = owner != null && saved.owner == owner
    val fix = saved.fix.takeIf { ready && permission }

    LaunchedEffect(owner, permission, ready) {
        if (owner == null || !permission || !ready || fix != null) {
            return@LaunchedEffect
        }

        try {
            val last = withTimeoutOrNull(1500.milliseconds) {
                val fineGranted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED

                val coarseGranted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED

                if (!fineGranted && !coarseGranted) {
                    positionMemory.clear(owner)
                    return@withTimeoutOrNull null
                }

                try {
                    LocationServices.getFusedLocationProviderClient(context)
                        .lastLocation
                        .await()
                } catch (_: SecurityException) {
                    positionMemory.clear(owner)
                    null
                }
            }

            if (last != null && locationPermissionGranted(context)) {
                positionMemory.record(
                    owner,
                    last.toResidentMapFix(),
                    SystemClock.elapsedRealtimeNanos(),
                    System.currentTimeMillis()
                )
            }
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
        }
    }

    return ResidentMapPositionUi(
        ready = ready,
        fix = fix,
        hasPermission = permission,
        gpsEnabled = enabled,
        isCurrent = permission &&
                enabled &&
                fix?.isRecent(
                    nowNanos,
                    System.currentTimeMillis()
                ) == true,
        publish = { location ->
            if (
                owner != null &&
                locationPermissionGranted(context) &&
                locationEnabled(context)
            ) {
                positionMemory.record(
                    owner,
                    location.toResidentMapFix(),
                    SystemClock.elapsedRealtimeNanos(),
                    System.currentTimeMillis()
                )
            } else {
                false
            }
        }
    )
}