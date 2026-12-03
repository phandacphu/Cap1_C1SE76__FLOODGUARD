package com.example.floodguard.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.example.floodguard.R

@Composable
fun FloodGuardEmblem(
    modifier: Modifier = Modifier
) {
    Image(
        painter = painterResource(R.drawable.floodguard_logo),
        contentDescription = "Logo FLOODGUARD",
        modifier = modifier.size(64.dp),
        contentScale = ContentScale.Fit
    )
}