package com.example.floodguard.ui.screens.rescue

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.floodguard.data.repository.RescueFloodWarningV2
import com.example.floodguard.data.model.FloodAreaDto
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

internal sealed interface RescueMapLoadState<out T> {
    data object Loading : RescueMapLoadState<Nothing>
    data object Empty : RescueMapLoadState<Nothing>
    data class Data<T>(val items: List<T>) : RescueMapLoadState<T>
    data class Error(val message: String) : RescueMapLoadState<Nothing>
}

internal data class RescueMapDataUiState(
    val floodAreas: RescueMapLoadState<FloodAreaDto> = RescueMapLoadState.Loading,
    val activeWarnings: RescueMapLoadState<RescueFloodWarningV2> = RescueMapLoadState.Loading,
    val floodAreasBackgroundError: String? = null
) {
    val isLoading: Boolean
        get() = floodAreas is RescueMapLoadState.Loading || activeWarnings is RescueMapLoadState.Loading
}

internal data class RescueEmbeddedGpsPresentation(
    val status: String,
    val actionLabel: String,
    val showChangePermission: Boolean,
    val canLocate: Boolean
)

internal fun presentRescueEmbeddedGps(
    state: RescueMapLocationState,
    hasMapConfiguration: Boolean
): RescueEmbeddedGpsPresentation {
    val freshFix = state.fix
    val lastFix = state.lastKnownFix
    val displayedFix = freshFix ?: lastFix

    val status = when {
        state.isLoading -> "Đang cập nhật vị trí GPS…"
        freshFix == null && lastFix != null ->
            "Vị trí lần cuối (chưa cập nhật)"
        freshFix?.isApproximate == true ->
            "GPS gần đúng"
        freshFix != null ->
            "GPS lần lấy gần nhất"
        else -> state.message
    }

    return RescueEmbeddedGpsPresentation(
        status = status,
        actionLabel = state.actionLabel,
        showChangePermission = displayedFix?.isApproximate == true,
        canLocate = !state.isLoading && hasMapConfiguration
    )
}
internal data class RescueMapWarningPresentation(
    val loadState: RescueMapLoadState<RescueFloodWarningV2>,
    val staleNotice: String?
)

internal fun presentRescueMapWarnings(
    state: RescueWarningV2ActiveMapState,
    accessBlocked: Boolean
): RescueMapWarningPresentation {
    val loadState: RescueMapLoadState<RescueFloodWarningV2> = when {
        accessBlocked -> RescueMapLoadState.Error(
            "Không thể truy cập cảnh báo. Hãy đăng nhập lại."
        )
        state.isLoading && !state.hasLoaded -> RescueMapLoadState.Loading
        state.errorMessage != null && !state.hasLoaded ->
            RescueMapLoadState.Error(state.errorMessage)
        !state.hasLoaded -> RescueMapLoadState.Loading
        state.warnings.isEmpty() -> RescueMapLoadState.Empty
        else -> RescueMapLoadState.Data(state.warnings)
    }

    val notice = when {
        accessBlocked || !state.hasLoaded -> null
        state.errorMessage != null ->
            "Chưa thể cập nhật cảnh báo V2: ${state.errorMessage}. " +
                "Đang hiển thị dữ liệu lần tải trước; trạng thái có thể đã thay đổi."
        state.isStale || state.isLoading ->
            "Đang làm mới cảnh báo V2. Dữ liệu đang hiển thị là lần tải trước."
        else -> null
    }

    return RescueMapWarningPresentation(loadState, notice)
}
internal fun refreshRescueMapSources(
    accessBlocked: Boolean,
    refreshAreas: () -> Unit,
    refreshHistory: () -> Unit,
    refreshWarningsIfIdle: () -> Unit
) {
    // Public map data is independent of protected warning access.
    refreshAreas()
    refreshHistory()

    if (!accessBlocked) {
        refreshWarningsIfIdle()
    }
}
/** The existing repositories are supplied by the map's ViewModel initializer.
 * Initial requests run once per ViewModel; GPS/camera changes never trigger a refresh.
 */
internal class RescueMapDataViewModel(
    private val loadFloodAreas: suspend () -> Result<List<FloodAreaDto>>,
    private val loadActiveWarnings: suspend () -> Result<List<RescueFloodWarningV2>>
) : ViewModel() {
    private val _uiState = MutableStateFlow(RescueMapDataUiState())
    val uiState = _uiState.asStateFlow()
    private var areaJob: Job? = null
    private var warningJob: Job? = null

    init {
        refresh()
    }

    fun refresh() {
        if (areaJob?.isActive == true || warningJob?.isActive == true) return
        retryFloodAreas()
        retryActiveWarnings()
    }

    fun isAreaRefreshRunning(): Boolean = areaJob?.isActive == true

    fun refreshFloodAreasInBackground() {
        if (areaJob?.isActive == true) return

        val previous = _uiState.value.floodAreas
        areaJob = viewModelScope.launch {
            val result = loadLayer(
                loadFloodAreas,
                "Chưa cập nhật được vùng ngập."
            )

            _uiState.update { state ->
                if (
                    result is RescueMapLoadState.Error &&
                    (
                        previous is RescueMapLoadState.Data ||
                            previous is RescueMapLoadState.Empty
                    )
                ) {
                    state.copy(
                        floodAreasBackgroundError =
                            "Chưa cập nhật được vùng ngập; đang giữ dữ liệu lần tải trước."
                    )
                } else {
                    state.copy(
                        floodAreas = result,
                        floodAreasBackgroundError = null
                    )
                }
            }
        }
    }

    fun retryFloodAreas() {
        if (areaJob?.isActive == true) return
        areaJob = viewModelScope.launch {
            _uiState.update {
                it.copy(
                    floodAreas = RescueMapLoadState.Loading,
                    floodAreasBackgroundError = null
                )
            }
            val result = loadLayer(loadFloodAreas, "Không tải được vùng ngập. Kiểm tra kết nối rồi thử lại.")
            _uiState.update { it.copy(floodAreas = result) }
        }
    }

    fun retryActiveWarnings() {
        if (warningJob?.isActive == true) return
        warningJob = viewModelScope.launch {
            _uiState.update { it.copy(activeWarnings = RescueMapLoadState.Loading) }
            val result = loadLayer(loadActiveWarnings, "Không tải được cảnh báo. Kiểm tra kết nối rồi thử lại.")
            _uiState.update { it.copy(activeWarnings = result) }
        }
    }

    private suspend fun <T> loadLayer(
        load: suspend () -> Result<List<T>>,
        errorMessage: String
    ): RescueMapLoadState<T> = try {
        val items = load().getOrThrow().toList()
        if (items.isEmpty()) RescueMapLoadState.Empty else RescueMapLoadState.Data(items)
    } catch (error: CancellationException) {
        throw error
    } catch (_: Exception) {
        RescueMapLoadState.Error(errorMessage)
    }
}
