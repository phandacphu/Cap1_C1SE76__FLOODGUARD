package com.example.floodguard.domain.model

data class Warning(
    val id: String,
    val title: String,
    val content: String,
    val severity: String,
    val area: String,
    val startTime: String,
    val endTime: String? = null,
    val isEnabled: Boolean = true,
    val isEffectiveNow: Boolean = true,
    val timeStatus: WarningTimeStatus = WarningTimeStatus.UNKNOWN,



    val metricLeftLabel: String? = null,
    val metricLeftValue: String? = null,

    val metricRightLabel: String? = null,
    val metricRightValue: String? = null,

    val footerText: String? = null
)