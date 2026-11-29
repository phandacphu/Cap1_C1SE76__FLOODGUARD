package com.example.floodguard.core.notifications

import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.withTimeoutOrNull

internal class FloodLocationRefreshQueue {
    private val requests = Channel<Unit>(Channel.CONFLATED)

    fun request(): Boolean =
        requests.trySend(Unit).isSuccess

    fun discardPending() {
        while (requests.tryReceive().isSuccess) {
            // Các yêu cầu đang chờ được phục vụ bởi lượt sắp bắt đầu.
        }
    }

    suspend fun awaitNext(timeoutMillis: Long): Boolean =
        withTimeoutOrNull(timeoutMillis) {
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