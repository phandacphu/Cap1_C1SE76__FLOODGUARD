package com.example.floodguard.core.refresh

import android.os.SystemClock
import com.example.floodguard.core.network.ApiClient
import retrofit2.http.GET
import retrofit2.http.Headers

data class DataRefreshEnvelope(
    val success: Boolean? = null,
    val data: DataRefreshPayload? = null
)

data class DataRefreshPayload(
    val refreshSettings: DataRefreshConfiguration? = null
)

interface DataRefreshApi {
    @Headers("Cache-Control: no-store")
    @GET("api/data-refresh-settings")
    suspend fun read(): DataRefreshEnvelope
}

object MobileDataRefresh {
    private val policy = DataRefreshPolicy(
        clock = { SystemClock.elapsedRealtime() },
        load = {
            val response = ApiClient.dataRefreshApi.read()
            check(response.success == true)
            requireNotNull(response.data?.refreshSettings)
        }
    )

    suspend fun intervalMs(): Long = policy.intervalMs()
}