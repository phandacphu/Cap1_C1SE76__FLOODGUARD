package com.example.floodguard.core.notifications

import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.time.Duration.Companion.milliseconds

internal class FloodLocationRefreshQueue {
    private val requests = Channel<Unit>(Channel.CONFLATED)

    fun request(): Boolean =
        requests.trySend(Unit).isSuccess

    fun discardPending() {
        while (requests.tryReceive().isSuccess) {
        }
    }

    suspend fun awaitNext(timeoutMillis: Long): Boolean =
        withTimeoutOrNull(timeoutMillis.milliseconds) {
            requests.receive()
            true
        } ?: false

    suspend fun awaitRequest() {
        requests.receive()
    }

    fun close() {
        requests.close()
    }
}