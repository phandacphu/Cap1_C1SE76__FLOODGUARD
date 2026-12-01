package com.example.floodguard.core.notifications

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class FloodLocationRefreshQueueTest {

    @Test
    fun manualRefreshWakesPeriodicWait() = runTest {
        val queue = FloodLocationRefreshQueue()
        val waiting = async { queue.awaitNext(30_000L) }

        runCurrent()
        advanceTimeBy(1_000L)

        assertTrue(queue.request())
        runCurrent()

        assertTrue(waiting.await())
        assertEquals(1_000L, currentTime)

        queue.close()
    }

    @Test
    fun repeatedRequestsProduceOnlyOnePendingRefresh() = runTest {
        val queue = FloodLocationRefreshQueue()

        repeat(20) {
            assertTrue(queue.request())
        }

        assertTrue(queue.awaitNext(30_000L))

        val next = async { queue.awaitNext(30_000L) }
        runCurrent()
        assertFalse(next.isCompleted)

        advanceTimeBy(30_000L)
        runCurrent()

        assertFalse(next.await())
        queue.close()
    }

    @Test
    fun closedSessionCannotWakeNewSession() = runTest {
        val oldQueue = FloodLocationRefreshQueue()
        oldQueue.request()
        oldQueue.close()

        val newQueue = FloodLocationRefreshQueue()

        assertFalse(oldQueue.request())

        val waiting = async { newQueue.awaitNext(1_000L) }
        runCurrent()
        assertFalse(waiting.isCompleted)

        advanceTimeBy(1_000L)
        runCurrent()

        assertFalse(waiting.await())
        newQueue.close()
    }
}