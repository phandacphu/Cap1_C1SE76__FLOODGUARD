package com.example.floodguard.ui.screens.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.floodguard.ui.navigation.AppRoutes
import com.example.floodguard.ui.components.FloodGuardBottomBar
import com.example.floodguard.ui.components.ResidentTopBar

private val HomeBackground = Color(0xFF06111D)

private val CardBackground = Color(0xFF0D1B29)

private val CardBackground2 = Color(0xFF102231)

private val BorderColor = Color(0xFF1D3547)

private val WhiteText = Color(0xFFF3F7FA)

private val GrayText = Color(0xFF8FA6B8)

private val GreenColor = Color(0xFF3DDC97)

private val OrangeColor = Color(0xFFFFA726)

private val RedColor = Color(0xFFFF4D4D)

@Composable
fun HomeScreen(
    viewModel: HomeViewModel = viewModel(),
    onWarningClick: () -> Unit = {},
    onNotificationClick: () -> Unit = {},
    onProfileClick: () -> Unit = {},
    onSosClick: () -> Unit = {},
    onMapClick: () -> Unit = {},
    onSafeLocationClick: () -> Unit = {},
    onBottomNavigate: (String) -> Unit = {},
    warningContent: (@Composable () -> Unit)? = null
) {
    val state by viewModel.uiState

    Scaffold(
        containerColor = HomeBackground,
        topBar = {
            ResidentTopBar(title = "FLOODGUARD")
        },
        bottomBar = {
            FloodGuardBottomBar(
                currentRoute = AppRoutes.HOME,
                onNavigate = onBottomNavigate
            )
        }
    ) { innerPadding ->

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(HomeBackground)
        ) {

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {

                warningContent?.invoke()

                if (state.regionalFloodInfo.isNotEmpty()) {
                    SectionTitle(
                        title = "TỔNG HỢP KHU VỰC",
                        subtitle = "Thông tin cảnh báo theo khu vực"
                    )

                    RegionalSummaryCard(
                        data = state.regionalFloodInfo
                    )
                }

                Text(
                    text =
                        "Hệ thống cảnh báo lũ & hỗ trợ cứu hộ",
                    color = GrayText,
                    fontSize = 10.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun SectionTitle(
    title: String,
    subtitle: String
) {

    Column {

        Text(
            text = title,

            color = WhiteText,

            fontSize = 15.sp,

            fontWeight =
                FontWeight.Bold
        )


        Spacer(
            modifier =
                Modifier.height(3.dp)
        )


        Text(
            text = subtitle,

            color = GrayText,

            fontSize = 11.sp
        )
    }
}

@Composable
private fun RegionalSummaryCard(
    data: List<RegionalFloodInfo>
) {

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .border(
                1.dp,
                BorderColor,
                RoundedCornerShape(15.dp)
            ),

        shape =
            RoundedCornerShape(15.dp),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    CardBackground
            )
    ) {

        Column(
            modifier =
                Modifier.fillMaxWidth()
        ) {

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        CardBackground2
                    )
                    .padding(
                        horizontal = 12.dp,
                        vertical = 11.dp
                    )
            ) {

                Text(
                    text = "KHU VỰC",

                    modifier =
                        Modifier.weight(1.3f),

                    color = GrayText,

                    fontSize = 9.sp,

                    fontWeight =
                        FontWeight.Bold
                )


                Text(
                    text = "CẤP",

                    modifier =
                        Modifier.weight(0.8f),

                    color = GrayText,

                    fontSize = 9.sp,

                    fontWeight =
                        FontWeight.Bold
                )


                Text(
                    text = "TRẠNG THÁI",

                    modifier =
                        Modifier.weight(1f),

                    color = GrayText,

                    fontSize = 9.sp,

                    fontWeight =
                        FontWeight.Bold
                )
            }


            data.forEachIndexed {
                    index,
                    item ->

                RegionalRow(
                    item = item
                )


                if (
                    index <
                    data.lastIndex
                ) {

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(1.dp)
                            .background(
                                BorderColor
                            )
                    )
                }
            }
        }
    }
}

@Composable
private fun RegionalRow(
    item: RegionalFloodInfo
) {

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(
                horizontal = 12.dp,
                vertical = 12.dp
            ),

        verticalAlignment =
            Alignment.CenterVertically
    ) {

        Text(
            text =
                item.area,

            modifier =
                Modifier.weight(1.3f),

            color = WhiteText,

            fontSize = 11.sp,

            fontWeight =
                FontWeight.Medium
        )


        Text(
            text =
                item.level,

            modifier =
                Modifier.weight(0.8f),

            color =
                when {

                    item.level.contains("2") ->
                        RedColor

                    item.level.contains("1") ->
                        OrangeColor

                    else ->
                        GreenColor
                },

            fontSize = 11.sp,

            fontWeight =
                FontWeight.Bold
        )


        Text(
            text =
                item.status,

            modifier =
                Modifier.weight(1f),

            color =
                when (
                    item.status
                ) {

                    "Nguy hiểm" ->
                        RedColor

                    "Cảnh giác" ->
                        OrangeColor

                    else ->
                        GreenColor
                },

            fontSize = 10.sp
        )
    }
}
