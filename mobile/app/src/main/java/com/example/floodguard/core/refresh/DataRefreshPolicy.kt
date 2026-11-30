package com.example.floodguard.core.refresh

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

data class DataRefreshConfiguration(
    val mode: String? = null,
    val intervalMs: Long? = null,
    val revision: Long? = null
)

internal class DataRefreshPolicy(
    private val clock: () -> Long,
    private val load: suspend () -> DataRefreshConfiguration
) {
    private val mutex = Mutex()
    private var currentInterval = 30_000L
    private var revision = 0L
    private var nextCheckAt = Long.MIN_VALUE

    suspend fun intervalMs(): Long = mutex.withLock {
        if (clock() < nextCheckAt) return@withLock currentInterval

        try {
            val candidate = load()
            val expected = when (candidate.mode) {
                "normal" -> 30_000L
                "demo" -> 5_000L
                else -> error("Invalid refresh mode")
            }

            require(candidate.intervalMs == expected)
            val incomingRevision = requireNotNull(candidate.revision)
            require(incomingRevision in 0L..9_007_199_254_740_991L)
            require(incomingRevision >= revision)
            require(
                incomingRevision != revision ||
                    expected == currentInterval
            )

            currentInterval = expected
            revision = incomingRevision
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            // Keep the last confirmed interval.
            // Before any successful read, use normal/30 seconds.
        }

        nextCheckAt = clock() + currentInterval
        currentInterval
    }
}