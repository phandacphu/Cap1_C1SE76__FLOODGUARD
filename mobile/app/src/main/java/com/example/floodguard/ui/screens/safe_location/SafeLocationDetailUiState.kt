package com.example.floodguard.ui.screens.safe_location

import com.example.floodguard.domain.model.SafeLocation

data class SafeLocationDetailUiState(
    val isLoading: Boolean = false,


    val location: SafeLocation? = null,


    val errorMessage: String? = null,

    val isUnavailable: Boolean = false,


    val isMockData: Boolean = true
)