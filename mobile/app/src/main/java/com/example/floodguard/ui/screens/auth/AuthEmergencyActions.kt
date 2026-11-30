package com.example.floodguard.ui.screens.auth

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.core.net.toUri

internal fun openEmergencyDialer(context: Context) {
    try {
        context.startActivity(
            Intent(
                Intent.ACTION_DIAL,
                "tel:114".toUri()
            )
        )
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(
            context,
            "Thiết bị không có ứng dụng điện thoại.",
            Toast.LENGTH_LONG
        ).show()
    } catch (_: SecurityException) {
        Toast.makeText(
            context,
            "Thiết bị không cho phép mở bàn phím gọi.",
            Toast.LENGTH_LONG
        ).show()
    }
}