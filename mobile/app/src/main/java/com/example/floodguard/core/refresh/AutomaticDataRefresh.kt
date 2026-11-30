package com.example.floodguard.core.refresh

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive

@Composable
internal fun AutomaticDataRefresh(
    refreshKey: Any?,
    enabled: Boolean = true,
    isBusy: () -> Boolean,
    onRefresh: () -> Unit
) {
    val owner = LocalLifecycleOwner.current
    val latestBusy by rememberUpdatedState(isBusy)
    val latestRefresh by rememberUpdatedState(onRefresh)

    LaunchedEffect(owner, refreshKey, enabled) {
        if (!enabled) return@LaunchedEffect

        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (currentCoroutineContext().isActive) {
                delay(MobileDataRefresh.intervalMs())
                if (!latestBusy()) {
                    latestRefresh()
                }
            }
        }
    }
}