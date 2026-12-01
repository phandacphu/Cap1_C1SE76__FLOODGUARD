package com.example.floodguard.ui.theme

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.os.Build
import android.view.View
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

private val DarkColorScheme = darkColorScheme(
    primary = Purple80,
    secondary = PurpleGrey80,
    tertiary = Pink80
)

private val LightColorScheme = lightColorScheme(
    primary = Purple40,
    secondary = PurpleGrey40,
    tertiary = Pink40

)

@Composable
fun FloodGuardTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = true,
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }

        darkTheme -> DarkColorScheme
        else -> LightColorScheme
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}

private fun findThemeActivity(context: Context): Activity? {
    var current = context

    while (current is ContextWrapper) {
        if (current is Activity) return current

        val base = current.baseContext
        if (base === current) return null
        current = base
    }

    return current as? Activity
}

@Composable
fun StatusBarAppearance(darkIcons: Boolean) {
    val view = LocalView.current
    val lifecycleOwner = LocalLifecycleOwner.current

    if (view.isInEditMode) return

    DisposableEffect(view, lifecycleOwner, darkIcons) {
        val window = findThemeActivity(view.context)?.window
        var previousDarkIcons: Boolean? = null

        val applyStyle = Runnable {
            if (window != null && view.isAttachedToWindow) {
                val controller =
                    WindowCompat.getInsetsController(window, view)

                if (previousDarkIcons == null) {
                    previousDarkIcons =
                        controller.isAppearanceLightStatusBars
                }

                controller.isAppearanceLightStatusBars = darkIcons
            }
        }

        val attachListener = object : View.OnAttachStateChangeListener {
            override fun onViewAttachedToWindow(attachedView: View) {
                attachedView.post(applyStyle)
            }

            override fun onViewDetachedFromWindow(detachedView: View) = Unit
        }

        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                view.post(applyStyle)
            }
        }

        view.addOnAttachStateChangeListener(attachListener)
        lifecycleOwner.lifecycle.addObserver(observer)
        view.post(applyStyle)

        onDispose {
            view.removeCallbacks(applyStyle)
            view.removeOnAttachStateChangeListener(attachListener)
            lifecycleOwner.lifecycle.removeObserver(observer)

            if (window != null) {
                previousDarkIcons?.let { previous ->
                    WindowCompat.getInsetsController(window, view)
                        .isAppearanceLightStatusBars = previous
                }
            }
        }
    }
}