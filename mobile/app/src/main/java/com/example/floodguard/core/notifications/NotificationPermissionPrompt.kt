package com.example.floodguard.core.notifications

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat

@Composable
fun NotificationPermissionPrompt(eligible: Boolean) {
    val context = LocalContext.current
    var dismissed by rememberSaveable { mutableStateOf(false) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        NotificationDeviceRuntime.get(context.applicationContext).onResume()
    }
    if (!eligible || dismissed || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return

    AlertDialog(
        onDismissRequest = { dismissed = true },
        title = { Text("Nhận cảnh báo lũ") },
        text = { Text("Cho phép FloodGuard gửi thông báo khi có bản tin cảnh báo mới.") },
        confirmButton = {
            TextButton(onClick = {
                dismissed = true
                launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }) { Text("Cho phép") }
        },
        dismissButton = { TextButton(onClick = { dismissed = true }) { Text("Để sau") } }
    )
}
