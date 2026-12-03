package com.example.floodguard.core.refresh

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DataRefreshPolicyTest {
    @Test
    fun unavailableServerUsesNormalAndCachesFailure() = runBlocking {
        var calls = 0
        val policy = DataRefreshPolicy(clock = { 0L }) {
            calls++
            error("offline")
        }

        assertEquals(30_000L, policy.intervalMs())
        assertEquals(30_000L, policy.intervalMs())
        assertEquals(1, calls)
    }

    @Test
    fun concurrentConsumersShareOneLoad() = runBlocking {
        var calls = 0
        val policy = DataRefreshPolicy(clock = { 0L }) {
            calls++
            DataRefreshConfiguration("demo", 5_000L, 1L)
        }

        val values = List(8) {
            async { policy.intervalMs() }
        }.awaitAll()

        assertTrue(values.all { it == 5_000L })
        assertEquals(1, calls)
    }

    @Test
    fun demoCanReturnToNormalAfterCacheExpires() = runBlocking {
        var now = 0L
        var calls = 0
        var response = DataRefreshConfiguration("demo", 5_000L, 1L)
        val policy = DataRefreshPolicy(clock = { now }) {
            calls++
            response
        }

        assertEquals(5_000L, policy.intervalMs())
        response = DataRefreshConfiguration("normal", 30_000L, 2L)
        now = 4_999L
        assertEquals(5_000L, policy.intervalMs())
        assertEquals(1, calls)

        now = 5_000L
        assertEquals(30_000L, policy.intervalMs())
        assertEquals(2, calls)
    }

    @Test
    fun arbitraryIntervalsAreRejected() = runBlocking {
        val policy = DataRefreshPolicy(clock = { 0L }) {
            DataRefreshConfiguration("demo", 1_000L, 1L)
        }

        assertEquals(30_000L, policy.intervalMs())
    }

    @Test
    fun olderRevisionCannotRollBackConfirmedMode() = runBlocking {
        var now = 0L
        var response = DataRefreshConfiguration("demo", 5_000L, 3L)
        val policy = DataRefreshPolicy(clock = { now }) { response }

        assertEquals(5_000L, policy.intervalMs())
        response = DataRefreshConfiguration("normal", 30_000L, 2L)
        now = 5_000L

        assertEquals(5_000L, policy.intervalMs())
    }

    @Test
    fun cancellationPropagatesWithoutCachingFailure() = runBlocking {
        var calls = 0
        val policy = DataRefreshPolicy(clock = { 0L }) {
            calls++
            if (calls == 1) throw CancellationException("screen stopped")
            DataRefreshConfiguration("demo", 5_000L, 1L)
        }

        var cancelled = false
        try {
            policy.intervalMs()
        } catch (_: CancellationException) {
            cancelled = true
        }

        assertTrue(cancelled)
        assertEquals(5_000L, policy.intervalMs())
        assertEquals(2, calls)
    }
}