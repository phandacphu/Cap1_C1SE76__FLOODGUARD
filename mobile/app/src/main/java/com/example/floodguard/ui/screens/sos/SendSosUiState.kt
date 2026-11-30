
package com.example.floodguard.ui.screens.sos

import com.example.floodguard.data.model.SosSubmissionPhase

enum class SosSituation(val label: String) {
    TRAPPED("Bị mắc kẹt do ngập"),
    EVACUATION("Cần sơ tán khẩn cấp"),
    INJURED("Có người bị thương"),
    VULNERABLE("Người già / trẻ nhỏ cần hỗ trợ"),
    OTHER("Tình huống khác")
}
enum class SosWaterLevel(
    val label: String,
    val description: String
) {
    BELOW_KNEE("Dưới đầu gối", "~0.5m"),
    WAIST("Đến thắt lưng", "~0.8m"),
    CHEST("Đến ngực", "~1.2m"),
    DANGEROUS("Trên 2m / nguy cấp", "> 2.0m")
}

data class SosFormErrors(
    val situations: String? = null,
    val waterLevel: String? = null,
    val location: String? = null,
    val exactPeopleCount: String? = null
) {
    fun hasErrors(): Boolean =
        situations != null ||
                waterLevel != null ||
                location != null ||
                exactPeopleCount != null
}


data class SendSosUiState(
    val selectedSituations: Set<SosSituation> = emptySet(),
    val waterLevel: SosWaterLevel? = null,
    val note: String = "",
    val validationErrors: SosFormErrors = SosFormErrors(),


    val latitude: Double? = null,
    val longitude: Double? = null,


    val locationAccuracyMeters: Float? = null,


    val locationTimestampMillis: Long? = null,


    val isLoadingLocation: Boolean = false,
    val locationError: String? = null,



    val locationText: String = "Chưa xác định vị trí GPS",


    val exactPeopleCount: String = "",


    val isRestoringLocation: Boolean = false,


    val isLocationFromCache: Boolean = false,


    val locationSessionError: String? = null,


    val locationStorageWarning: String? = null,


    val isSubmitting: Boolean = false,
    val submitError: String? = null,
    val submittedSosId: String? = null,
    val pendingClientRequestId: String? = null,
    val pendingPhase: SosSubmissionPhase? = null,
    val smsStatus: String? = null

)
