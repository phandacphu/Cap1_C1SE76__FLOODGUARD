package com.example.floodguard.ui.screens.map

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.floodguard.data.repository.FloodAreaRepository
import com.example.floodguard.data.repository.FloodAlertRepository
import com.example.floodguard.data.repository.FloodHistoryRepository
import com.example.floodguard.data.repository.SafeLocationRepository
import com.example.floodguard.data.repository.FloodWarningV2ZonesRepository
import com.example.floodguard.data.repository.FloodWarningV2Repository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.withContext
import kotlinx.coroutines.CoroutineDispatcher
import java.io.IOException
import java.net.SocketTimeoutException
import retrofit2.HttpException


class FloodMapViewModel(
    private val floodAreaRepository: FloodAreaRepository,
    private val floodAlertRepository: FloodAlertRepository,
    private val safeLocationRepository: SafeLocationRepository,
    private val floodHistoryRepository: FloodHistoryRepository,
    private val parsingDispatcher: CoroutineDispatcher = Dispatchers.Default,
    private val warningZonesRepository: FloodWarningV2ZonesRepository? = null,
    private val floodWarningV2Repository: FloodWarningV2Repository? = null
) : ViewModel() {


    private val _uiState = MutableStateFlow(
        FloodMapUiState()
    )

    val uiState: StateFlow<FloodMapUiState> =
        _uiState.asStateFlow()

    private val excludedDemoFloodAreaIds = setOf(
        "ccf44-sample-flood-area-01",
        "TLpdPrxHD6D1pVECasus",
        "KzyV6q9mj5QkpxShKn3A"
    )

    init {
        refreshMapData()
    }

    fun loadFloodAreas() {
        if (_uiState.value.isLoadingFloodAreas) return

        _uiState.update {
            it.copy(
                isLoadingFloodAreas = true,
                floodAreasError = null
            )
        }

        launchMapRequest(
            request = {
                val received:
                        List<com.example.floodguard.data.model.FloodAreaDto?> =
                    floodAreaRepository.getFloodAreas().getOrThrow()

                val records = received.filterNot { area ->
                    area != null && area.id in excludedDemoFloodAreaIds
                }

                val mapped = withContext(parsingDispatcher) {
                    mapCitizenFloodAreas(records)
                }

                val acceptedIds = mapped.areas.map { it.id }.toSet()

                val acceptedRecords = records
                    .filterNotNull()
                    .filter { it.id in acceptedIds }

                acceptedRecords to mapped
            },
            onSuccess = { (records, mapped) ->
                _uiState.update { state ->
                    state.copy(
                        floodAreas = records,
                        citizenAreas = mapped.areas,
                        floodAreasUnsupportedTypeCount =
                            mapped.unsupportedTypeCount,
                        floodAreasInvalidRecordCount =
                            mapped.invalidRecordCount,
                        selectedCitizenAreaId =
                            state.selectedCitizenAreaId?.takeIf { id ->
                                mapped.areas.any { it.id == id }
                            },
                        floodAreasLoadedAt = System.currentTimeMillis(),
                        isLoadingFloodAreas = false,
                        floodAreasError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update { state ->
                    state.copy(
                        isLoadingFloodAreas = false,
                        floodAreasError = mapLoadError(
                            sourceName = "vùng ngập và vùng trũng",
                            loadedAt = state.floodAreasLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }

    fun loadFloodAlerts() {
        if (floodWarningV2Repository != null) {
            loadFloodWarningV2Alerts()
            return
        }

        if (_uiState.value.isLoadingFloodAlerts) return

        _uiState.update {
            it.copy(
                isLoadingFloodAlerts = true,
                floodAlertsError = null
            )
        }

        launchMapRequest(
            request = {
                floodAlertRepository.getActiveFloodAlerts()
                    .getOrThrow()
                    .filterNot { it.areaId in excludedDemoFloodAreaIds }
            },
            onSuccess = { alerts ->
                _uiState.update { state ->
                    state.copy(
                        floodAlerts = alerts,
                        selectedFloodAlertId =
                            state.selectedFloodAlertId?.takeIf { id ->
                                alerts.any { it.id == id }
                            },
                        floodAlertsLoadedAt = System.currentTimeMillis(),
                        isLoadingFloodAlerts = false,
                        floodAlertsError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update { state ->
                    state.copy(
                        isLoadingFloodAlerts = false,
                        floodAlertsError = mapLoadError(
                            sourceName = "cảnh báo",
                            loadedAt = state.floodAlertsLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }

    private fun loadFloodWarningV2Alerts() {
        val repository = floodWarningV2Repository ?: return
        if (_uiState.value.isLoadingFloodAlerts) return

        _uiState.update { state ->
            state.copy(
                isLoadingFloodAlerts = true,
                floodAlertsError = null,

                // Không ghép bản tin V2 vào areaId/severity của V1.
                floodAlerts = emptyList(),
                selectedFloodAlertId = null,
                floodWarningV2Alerts =
                    state.floodWarningV2Alerts ?: emptyList()
            )
        }

        launchMapRequest(
            request = {
                repository.getActiveAlerts().getOrThrow()
            },
            onSuccess = { alerts ->
                automaticAlertsBlocked = false
                _uiState.update { state ->
                    state.copy(
                        floodWarningV2Alerts = alerts,
                        floodAlerts = emptyList(),
                        selectedFloodAlertId = null,
                        floodAlertsLoadedAt = System.currentTimeMillis(),
                        isLoadingFloodAlerts = false,
                        floodAlertsError = null
                    )
                }
            },
            onFailure = { error ->
                val accessDenied =
                    error is HttpException &&
                            error.code() in setOf(401, 403)

                if (accessDenied) automaticAlertsBlocked = true

                _uiState.update { state ->
                    val loadedAt =
                        if (accessDenied) null
                        else state.floodAlertsLoadedAt

                    state.copy(
                        floodWarningV2Alerts =
                            if (accessDenied) emptyList()
                            else state.floodWarningV2Alerts,

                        floodAlerts = emptyList(),
                        selectedFloodAlertId = null,
                        floodAlertsLoadedAt = loadedAt,
                        isLoadingFloodAlerts = false,
                        floodAlertsError =
                            if (accessDenied) {
                                "Phiên đăng nhập hết hạn hoặc không có quyền đọc bản tin."
                            } else {
                                mapLoadError(
                                    sourceName = "bản tin cảnh báo",
                                    loadedAt = loadedAt,
                                    error = error
                                )
                            }
                    )
                }
            }
        )
    }


    fun loadSafeLocations() {
        if (_uiState.value.isLoadingSafeLocations) return

        _uiState.update {
            it.copy(
                isLoadingSafeLocations = true,
                safeLocationsError = null
            )
        }

        launchMapRequest(
            request = {
                safeLocationRepository.getSafeLocations()
                    .getOrThrow()
                    .filter { location ->
                        location.location.latitude.isFinite() &&
                                location.location.longitude.isFinite() &&
                                location.location.latitude in -90.0..90.0 &&
                                location.location.longitude in -180.0..180.0
                    }
            },
            onSuccess = { locations ->
                _uiState.update { state ->
                    state.copy(
                        safeLocations = locations,
                        selectedSafeLocationId =
                            state.selectedSafeLocationId?.takeIf { id ->
                                locations.any { it.id == id }
                            },
                        safeLocationsLoadedAt = System.currentTimeMillis(),
                        isLoadingSafeLocations = false,
                        safeLocationsError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update { state ->
                    state.copy(
                        isLoadingSafeLocations = false,
                        safeLocationsError = mapLoadError(
                            sourceName = "điểm tránh trú",
                            loadedAt = state.safeLocationsLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }


    fun toggleUserLayer() {
        _uiState.value =
            _uiState.value.copy(
                isUserLayerEnabled =
                    !_uiState.value.isUserLayerEnabled
            )
    }
    fun toggleFloodLayer() {
        _uiState.update { state ->
            val enabled = !state.isFloodLayerEnabled

            state.copy(
                isFloodLayerEnabled = enabled,
                isHistoryPointsLayerEnabled = enabled,
                isHistoryAreasLayerEnabled = enabled,
                isHistoryBuffersLayerEnabled = false,
                isHistoryRadarLayerEnabled = enabled,
                selectedCitizenAreaId =
                    state.selectedCitizenAreaId.takeIf { enabled },
                selectedHistoryPoint =
                    state.selectedHistoryPoint.takeIf { enabled },
                selectedFloodAlertId =
                    state.selectedFloodAlertId.takeIf { enabled }
            )
        }
    }

    fun toggleShelterLayer() {
        val currentState = _uiState.value
        val enabled = !currentState.isShelterLayerEnabled

        _uiState.value = currentState.copy(
            isShelterLayerEnabled = enabled,
            selectedSafeLocationId =
                if (enabled) currentState.selectedSafeLocationId
                else null
        )
    }

    fun toggleSafeRouteLayer() {
        _uiState.value =
            _uiState.value.copy(
                isSafeRouteLayerEnabled =
                    !_uiState.value.isSafeRouteLayerEnabled
            )
    }
    fun selectFloodAlert(
        alertId: String?
    ) {
        _uiState.value =
            _uiState.value.copy(
                selectedFloodAlertId = alertId,
                selectedCitizenAreaId = null,
                selectedHistoryPoint = null,
                selectedSafeLocationId = null,
            )
    }

    fun selectSafeLocation(locationId: String?) {
        val currentState = _uiState.value

        val selectedId = locationId?.takeIf { id ->
            currentState.isShelterLayerEnabled &&
                    currentState.safeLocations.any { it.id == id }
        }

        _uiState.value = currentState.copy(
            selectedSafeLocationId = selectedId,
            selectedFloodAlertId =
                if (selectedId != null) null
                else currentState.selectedFloodAlertId,
            selectedCitizenAreaId = null,
            selectedHistoryPoint = null
        )
    }

    fun toggleHistoryPointsLayer() {
        _uiState.update { state ->
            val enabled = !state.isHistoryPointsLayerEnabled

            state.copy(
                isHistoryPointsLayerEnabled = enabled,
                selectedHistoryPoint =
                    state.selectedHistoryPoint.takeIf { enabled }
            )
        }
    }


    fun toggleHistoryAreasLayer() {
        _uiState.update {
            it.copy(isHistoryAreasLayerEnabled = !it.isHistoryAreasLayerEnabled)
        }
    }

    fun loadHistoryAreas() {
        if (_uiState.value.isLoadingHistoryAreas) return
        _uiState.update {
            it.copy(
                isLoadingHistoryAreas = true,
                historyAreasLoadStatus = HistoricalLoadStatus.LOADING
            )
        }
        launchMapRequest(
            request = {
                val geojson = floodHistoryRepository.getAreas().getOrThrow()
                withContext(parsingDispatcher) {
                    parseHistoricalDrawnAreas(geojson).getOrThrow()
                }
            },
            onSuccess = { areas ->
                _uiState.update {
                    it.copy(
                        historyAreas = areas,
                        historyAreasLoadedAt = System.currentTimeMillis(),
                        historyAreasLoadStatus = HistoricalLoadStatus.SUCCESS,
                        isLoadingHistoryAreas = false,
                        historyAreasError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update {
                    it.copy(
                        historyAreasLoadStatus = HistoricalLoadStatus.FAILED,
                        isLoadingHistoryAreas = false,
                        historyAreasError = mapLoadError(
                            sourceName = "đa giác HIST do Admin vẽ",
                            loadedAt = it.historyAreasLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }

    fun loadHistoryPoints() {
        if (_uiState.value.isLoadingHistoryPoints) return

        _uiState.update {
            it.copy(
                historyPointsLoadStatus = HistoricalLoadStatus.LOADING,
                isLoadingHistoryPoints = true,
                historyPointsError = null
            )
        }

        launchMapRequest(
            request = {
                val geojson = floodHistoryRepository.getPoints()
                    .getOrThrow()

                withContext(parsingDispatcher) {
                    parseHistoricalFloodPointsValidated(geojson)
                        .getOrThrow()
                }
            },
            onSuccess = { parsed ->
                _uiState.update { state ->
                    val selectedPoint = state.selectedHistoryPoint
                        ?.let { selected ->
                            if (selected.id != null) {
                                parsed.points.singleOrNull {
                                    it.id == selected.id
                                }
                            } else {
                                parsed.points.singleOrNull {
                                    it == selected
                                }
                            }
                        }

                    state.copy(
                        historyPoints = parsed.points,
                        selectedHistoryPoint = selectedPoint,
                        historyPointsInvalidFeatureCount =
                            parsed.invalidFeatureCount,
                        historyPointsLoadedAt = System.currentTimeMillis(),
                        historyPointsLoadStatus = HistoricalLoadStatus.SUCCESS,
                        isLoadingHistoryPoints = false,
                        historyPointsError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update { state ->
                    state.copy(
                        historyPointsLoadStatus = HistoricalLoadStatus.FAILED,
                        isLoadingHistoryPoints = false,
                        historyPointsError = mapLoadError(
                            sourceName = "điểm ngập lịch sử",
                            loadedAt = state.historyPointsLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }


    fun toggleHistoryBuffersLayer() {
        _uiState.update {
            it.copy(
                isHistoryBuffersLayerEnabled =
                    !it.isHistoryBuffersLayerEnabled
            )
        }
    }


    fun loadHistoryBuffers() {

        if (
            _uiState.value.historyBuffersLoadStatus ==
            HistoricalLoadStatus.LOADING
        ) {
            return
        }

        _uiState.value = _uiState.value.copy(
            historyBuffersLoadStatus =
                HistoricalLoadStatus.LOADING,
            isLoadingHistoryBuffers = true,
            historyBuffersError = null
        )

        viewModelScope.launch {

            try {
                val geojson =
                    floodHistoryRepository.getBuffers()
                        .getOrThrow()


                val (featureCount, polygons, mapPolygons) =
                    withContext(parsingDispatcher) {

                        val featureGroups =
                            parseHistoricalFloodPolygonFeatures(
                                geojson
                            ).getOrThrow()

                        val polygons = featureGroups.flatten()

                        Triple(
                            featureGroups.size,
                            polygons,
                            prepareHistoricalMapPolygons(polygons)
                        )
                    }

                _uiState.value = _uiState.value.copy(
                    historyBufferFeatureCount = featureCount,
                    historyBufferPolygons = polygons,
                    historyBufferMapPolygons = mapPolygons,
                    historyBuffersLoadStatus =
                        HistoricalLoadStatus.SUCCESS,
                    isLoadingHistoryBuffers = false,
                    historyBuffersError = null
                )

            } catch (error: CancellationException) {
                throw error

            } catch (error: Exception) {

                _uiState.value = _uiState.value.copy(
                    historyBufferFeatureCount = 0,
                    historyBufferPolygons = emptyList(),
                    historyBufferMapPolygons = emptyList(),
                    historyBuffersLoadStatus =
                        HistoricalLoadStatus.FAILED,
                    isLoadingHistoryBuffers = false,
                    historyBuffersError =
                        error.message
                            ?: "Không thể tải vùng đệm lịch sử."
                )
            }
        }
    }


    fun toggleHistoryRadarLayer() {
        _uiState.update {
            it.copy(
                isHistoryRadarLayerEnabled =
                    !it.isHistoryRadarLayerEnabled
            )
        }
    }


    fun loadHistoryRadar() {
        if (_uiState.value.isLoadingHistoryRadar) return

        _uiState.update {
            it.copy(
                historyRadarLoadStatus = HistoricalLoadStatus.LOADING,
                isLoadingHistoryRadar = true,
                historyRadarError = null
            )
        }

        launchMapRequest(
            request = {
                val geojson = floodHistoryRepository.getRadar()
                    .getOrThrow()

                withContext(parsingDispatcher) {
                    val featureGroups =
                        parseHistoricalFloodPolygonFeatures(geojson)
                            .getOrThrow()

                    val polygons = featureGroups.flatten()

                    Triple(
                        featureGroups.size,
                        polygons,
                        prepareHistoricalMapPolygons(polygons)
                    )
                }
            },
            onSuccess = { result ->
                val (featureCount, polygons, mapPolygons) = result

                _uiState.update {
                    it.copy(
                        historyRadarFeatureCount = featureCount,
                        historyRadarPolygons = polygons,
                        historyRadarMapPolygons = mapPolygons,
                        historyRadarLoadedAt = System.currentTimeMillis(),
                        historyRadarLoadStatus = HistoricalLoadStatus.SUCCESS,
                        isLoadingHistoryRadar = false,
                        historyRadarError = null
                    )
                }
            },
            onFailure = { error ->
                _uiState.update { state ->
                    state.copy(
                        historyRadarLoadStatus = HistoricalLoadStatus.FAILED,
                        isLoadingHistoryRadar = false,
                        historyRadarError = mapLoadError(
                            sourceName = "vùng trũng từ radar tham khảo",
                            loadedAt = state.historyRadarLoadedAt,
                            error = error
                        )
                    )
                }
            }
        )
    }

    private fun prepareHistoricalMapPolygons(
        polygons: List<HistoricalFloodPolygon>
    ): List<HistoricalMapPolygon> {

        return polygons.map { polygon ->
            HistoricalMapPolygon(
                outer = polygon.outer.map { point ->
                    com.google.android.gms.maps.model.LatLng(
                        point.latitude,
                        point.longitude
                    )
                },
                holes = polygon.holes.map { hole ->
                    hole.map { point ->
                        com.google.android.gms.maps.model.LatLng(
                            point.latitude,
                            point.longitude
                        )
                    }
                }
            )
        }
    }

    fun loadWarningZones() {
        val repository = warningZonesRepository ?: return
        if (_uiState.value.isLoadingWarningZones) return

        _uiState.update {
            it.copy(
                isLoadingWarningZones = true,
                warningZonesError = null
            )
        }

        viewModelScope.launch {
            repository.getZones().fold(
                onSuccess = { collection ->
                    automaticZonesBlocked = false
                    _uiState.update {
                        it.copy(
                            warningZones = collection,
                            isLoadingWarningZones = false,
                            warningZonesError = null
                        )
                    }
                },
                onFailure = { error ->
                    val authorizationFailed =
                        error is HttpException &&
                                error.code() in setOf(401, 403)

                    if (authorizationFailed) automaticZonesBlocked = true

                    _uiState.update { state ->
                        val message = when {
                            authorizationFailed ->
                                "Không thể đọc bộ vùng bằng phiên hiện tại. " +
                                        "Vui lòng kiểm tra đăng nhập và quyền tài khoản."

                            state.warningZones != null ->
                                "Không thể cập nhật bộ vùng. " +
                                        "Đang hiển thị dữ liệu từ lần tải trước."

                            else ->
                                "Không thể tải bộ vùng cảnh báo. " +
                                        "Vui lòng thử lại."
                        }

                        state.copy(
                            warningZones =
                                if (authorizationFailed) null
                                else state.warningZones,
                            isLoadingWarningZones = false,
                            warningZonesError = message
                        )
                    }
                }
            )
        }
    }
    private var automaticAlertsBlocked = false
    private var automaticZonesBlocked = false

    fun isAutomaticMapRefreshBusy(): Boolean {
        val state = _uiState.value
        return state.isLoadingFloodAreas ||
            state.isLoadingFloodAlerts ||
            state.isLoadingSafeLocations ||
            state.isLoadingHistoryAreas ||
            state.isLoadingHistoryPoints ||
            state.isLoadingHistoryBuffers ||
            state.isLoadingHistoryRadar ||
            state.isLoadingWarningZones
    }

    fun refreshVisibleMapData() {
        if (isAutomaticMapRefreshBusy()) return
        val state = _uiState.value

        if (!automaticAlertsBlocked) {
            loadFloodAlerts()
        }

        if (state.isFloodLayerEnabled) {
            loadFloodAreas()

            if (!automaticZonesBlocked) {
                loadWarningZones()
            }

            if (state.isHistoryPointsLayerEnabled) loadHistoryPoints()
            if (state.isHistoryAreasLayerEnabled) loadHistoryAreas()
            if (state.isHistoryBuffersLayerEnabled) loadHistoryBuffers()
            if (state.isHistoryRadarLayerEnabled) loadHistoryRadar()
        }

        if (state.isShelterLayerEnabled) {
            loadSafeLocations()
        }
    }

    fun refreshMapData() {
        if (warningZonesRepository != null) {
            loadWarningZones()
        }
        val state = _uiState.value

        if (
            state.isLoadingFloodAreas ||
            state.isLoadingFloodAlerts ||
            state.isLoadingSafeLocations ||
            state.isLoadingHistoryAreas ||
            state.isLoadingHistoryPoints ||
            state.isLoadingHistoryBuffers ||
            state.isLoadingHistoryRadar
        ) {
            return
        }

        loadFloodAreas()
        loadFloodAlerts()
        loadSafeLocations()
        loadHistoryPoints()
        loadHistoryBuffers()
        loadHistoryAreas()
        loadHistoryRadar()
    }

    private fun <T> launchMapRequest(
        request: suspend () -> T,
        onSuccess: (T) -> Unit,
        onFailure: (Throwable) -> Unit
    ) {
        viewModelScope.launch {
            try {
                onSuccess(request())
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                onFailure(error)
            }
        }
    }

    private fun mapLoadError(
        sourceName: String,
        loadedAt: Long?,
        error: Throwable
    ): String {
        val detail = when (error) {
            is SocketTimeoutException ->
                "Máy chủ phản hồi chậm. Vui lòng thử lại."

            is IOException ->
                "Không thể kết nối. Vui lòng kiểm tra Internet và thử lại."

            else ->
                "Nguồn dữ liệu hiện chưa khả dụng. Vui lòng thử lại."
        }

        val previousData = if (loadedAt != null) {
            " Đang giữ dữ liệu từ lần tải thành công trước."
        } else {
            ""
        }

        return "Không thể tải $sourceName. $detail$previousData"
    }
    fun selectCitizenArea(areaId: String?) {
        _uiState.update { state ->
            state.copy(
                selectedCitizenAreaId = areaId?.takeIf { id ->
                    state.isFloodLayerEnabled &&
                            state.citizenAreas.any { it.id == id }
                },
                selectedHistoryPoint = null,
                selectedSafeLocationId = null,
                selectedFloodAlertId = null
            )
        }
    }

    fun selectHistoryPoint(point: HistoricalFloodPoint?) {
        _uiState.update { state ->
            state.copy(
                selectedHistoryPoint = point?.takeIf {
                    state.isFloodLayerEnabled &&
                            state.isHistoryPointsLayerEnabled &&
                            it in state.historyPoints
                },
                selectedCitizenAreaId = null,
                selectedSafeLocationId = null,
                selectedFloodAlertId = null
            )
        }
    }

    fun clearMapSelection() {
        _uiState.update {
            it.copy(
                selectedCitizenAreaId = null,
                selectedHistoryPoint = null,
                selectedSafeLocationId = null,
                selectedFloodAlertId = null
            )
        }
    }
}