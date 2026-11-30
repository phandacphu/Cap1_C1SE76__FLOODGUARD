package com.example.floodguard.domain.model

enum class SafeLocationStatus {
    AVAILABLE,
    LIMITED,
    MEDICAL,
    FULL,
    UNKNOWN
}

enum class SafeLocationFacility {
    CLEAN_WATER,
    ELECTRICITY,
    MEDICAL,
    HOT_MEALS,
    GENERATOR,
    RESCUE_PICKUP,
    EMERGENCY_CARE,
    OXYGEN,
    DOCTOR,
    AMBULANCE
}

data class SafeLocation(
    val id: String,
    val name: String,
    val address: String,
    val description: String = "",


    val latitude: Double,
    val longitude: Double,


    val distanceMeters: Int? = null,

    val type: String = "other",
    val distanceKm: Double? = null,
    val travelMinutes: Int? = null,


    val capacity: Int,
    val currentOccupancy: Int,


    val status: SafeLocationStatus,
    val statusDescription: String = "",


    val facilities: List<SafeLocationFacility> = emptyList(),


    val safetyNote: String = "",
    val isRouteSafe: Boolean = true,




    val buildingFloors: Int? = null,
    val elevationMeters: Double? = null,
    val buildingDescription: String = "",
    val accessDescription: String = "",


    val receptionAreas: List<SafeLocationReceptionArea> = emptyList(),


    val facilityDetails: List<SafeLocationFacilityDetail> = emptyList(),


    val evacuationAdvice: String = "",
    val floodWarningNote: String = "",


    val contacts: List<SafeLocationContact> = emptyList(),


    val isVerified: Boolean = false
) {
    val availableSlots: Int
        get() = (capacity - currentOccupancy).coerceAtLeast(0)

    val occupancyProgress: Float
        get() = if (capacity > 0) {
            (currentOccupancy.toFloat() / capacity)
                .coerceIn(0f, 1f)
        } else {
            0f
        }

    val isAcceptingPeople: Boolean
        get() = status == SafeLocationStatus.AVAILABLE ||
                status == SafeLocationStatus.LIMITED ||
                status == SafeLocationStatus.MEDICAL
}
data class SafeLocationReceptionArea(
    val name: String,
    val capacity: Int,
    val currentOccupancy: Int
) {
    val availableSlots: Int
        get() = (capacity - currentOccupancy).coerceAtLeast(0)
}

data class SafeLocationFacilityDetail(
    val facility: SafeLocationFacility,
    val description: String = "",
    val statusLabel: String = ""
)

data class SafeLocationContact(
    val name: String,
    val role: String = "",
    val phoneNumber: String = ""
)