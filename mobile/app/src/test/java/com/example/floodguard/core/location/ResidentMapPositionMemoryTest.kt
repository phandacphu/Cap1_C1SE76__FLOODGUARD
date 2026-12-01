package com.example.floodguard.core.location

import org.junit.Assert.*
import org.junit.Test

class ResidentMapPositionMemoryTest {
    private val fix = ResidentMapFix(
        latitude = 16.0,
        longitude = 108.0,
        timeMillis = 100_000L,
        elapsedNanos = 100_000_000_000L,
        accuracyMeters = 20f
    )

    @Test
    fun olderSampleCannotReplaceNewerSample() {
        val memory = ResidentMapPositionMemory()
        memory.activate("session-A")

        assertTrue(
            memory.record(
                "session-A", fix,
                110_000_000_000L, 110_000L
            )
        )

        assertFalse(
            memory.record(
                "session-A",
                fix.copy(
                    timeMillis = 99_000L,
                    elapsedNanos = 99_000_000_000L
                ),
                110_000_000_000L,
                110_000L
            )
        )

        assertEquals(fix, memory.state.value.fix)
    }

    @Test
    fun previousSessionCannotWriteOrClearNewSession() {
        val memory = ResidentMapPositionMemory()
        memory.activate("session-A")
        memory.record(
            "session-A", fix,
            110_000_000_000L, 110_000L
        )

        memory.activate("session-B")
        assertNull(memory.state.value.fix)

        assertFalse(
            memory.record(
                "session-A", fix,
                110_000_000_000L, 110_000L
            )
        )

        assertTrue(
            memory.record(
                "session-B", fix,
                110_000_000_000L, 110_000L
            )
        )

        memory.clear("session-A")
        assertEquals(fix, memory.state.value.fix)
    }

    @Test
    fun futureSampleIsRejected() {
        val memory = ResidentMapPositionMemory()
        memory.activate("session-A")

        assertFalse(
            memory.record(
                "session-A",
                fix.copy(timeMillis = 111_000L),
                110_000_000_000L,
                110_000L
            )
        )

        assertNull(memory.state.value.fix)
    }

    @Test
    fun oldSampleStopsBeingCurrentWithoutChangingTimestamp() {
        assertTrue(
            fix.isRecent(115_000_000_000L, 115_000L)
        )
        assertFalse(
            fix.isRecent(116_000_000_000L, 116_000L)
        )
        assertEquals(100_000L, fix.timeMillis)
    }
}