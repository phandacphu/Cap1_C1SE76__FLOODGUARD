package com.example.floodguard.ui.screens.auth

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast

internal fun openEmergencyDialer(context: Context) {
    try {
        context.startActivity(
            Intent(
                Intent.ACTION_DIAL,
                Uri.parse("tel:114")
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