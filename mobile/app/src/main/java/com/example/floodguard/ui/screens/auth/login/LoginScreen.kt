package com.example.floodguard.ui.screens.auth.login

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalContext
import com.example.floodguard.ui.screens.auth.openEmergencyDialer
import com.example.floodguard.ui.theme.StatusBarAppearance
import com.example.floodguard.ui.components.FloodGuardEmblem
import com.example.floodguard.ui.components.AuthPrimaryButton
import com.example.floodguard.ui.components.AuthEmergencyButton

private val FloodBackground = Color(0xFF031525)

private val FloodCard = Color(0xFF112536)

private val FloodInput = Color(0xFF001321)

private val FloodCyan = Color(0xFF00D9F5)

private val FloodCyanLight = Color(0xFF9DEEFF)

private val FloodTextPrimary = Color(0xFFDDF7FF)

private val FloodTextSecondary = Color(0xFFB0BDC6)

private val FloodTextMuted = Color(0xFF728592)

private val FloodError = Color(0xFFFF7474)

@Composable
fun LoginScreen(
    viewModel: LoginViewModel,
    onLoginSuccess: () -> Unit = {},
    onRegisterClick: () -> Unit = {},
    onForgotPasswordClick: () -> Unit = {},
    onCall114Click: (() -> Unit)? = null
) {

    StatusBarAppearance(darkIcons = false)

    val context = LocalContext.current

    val uiState by viewModel.uiState.collectAsState()

    LaunchedEffect(uiState.loginSuccess) {

        if (uiState.loginSuccess) {

            onLoginSuccess()

            viewModel.resetLoginSuccess()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(FloodBackground)
    ) {

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(
                    start = 22.dp,
                    end = 22.dp,
                    bottom = 16.dp
                )
        ) {

            Spacer(Modifier.height(24.dp))

            FloodGuardLogo(
                modifier = Modifier.align(
                    Alignment.CenterHorizontally
                )
            )

            Spacer(Modifier.height(12.dp))

            Text(
                text = "FLOODGUARD",
                modifier = Modifier.fillMaxWidth(),
                color = FloodTextPrimary,
                fontFamily = FontFamily.SansSerif,
                fontSize = 24.sp,
                lineHeight = 30.sp,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center
            )

            Spacer(Modifier.height(6.dp))

            Text(
                text = "Cảnh báo lũ & hỗ trợ cứu hộ",
                modifier = Modifier.fillMaxWidth(),
                color = FloodTextSecondary,
                fontSize = 14.sp,
                lineHeight = 20.sp,
                textAlign = TextAlign.Center
            )

            Spacer(Modifier.height(36.dp))

            LoginCard(
                uiState = uiState,

                onIdentifierChange =
                    viewModel::onIdentifierChange,

                onPasswordChange =
                    viewModel::onPasswordChange,

                onPasswordVisibilityClick =
                    viewModel::togglePasswordVisibility,

                onRememberChange =
                    viewModel::onRememberMeChange,

                onForgotPasswordClick =
                    onForgotPasswordClick,

                onLoginClick = {
                    viewModel.login()
                }
            )

            Spacer(
                modifier = Modifier.height(12.dp)
            )

            RegisterSection(
                onRegisterClick = {
                    viewModel.clearLoginForm()
                    onRegisterClick()
                }
            )

            Spacer(
                modifier = Modifier.height(12.dp)
            )

            Emergency114Button(
                onClick = {
                    if (onCall114Click != null) {
                        onCall114Click()
                    } else {
                        openEmergencyDialer(context)
                    }
                },
                modifier = Modifier.align(
                    Alignment.CenterHorizontally
                )
            )
        }
    }
}

@Composable
private fun FloodGuardLogo(
    modifier: Modifier = Modifier
) {
    FloodGuardEmblem(modifier = modifier)
}

@Composable
private fun LoginCard(
    uiState: LoginUiState,
    onIdentifierChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onPasswordVisibilityClick: () -> Unit,
    onRememberChange: (Boolean) -> Unit,
    onForgotPasswordClick: () -> Unit,
    onLoginClick: () -> Unit
) {

    Card(
        modifier =
            Modifier.fillMaxWidth(),

        shape =
            RoundedCornerShape(16.dp),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    FloodCard
            )
    ) {

        Column(
            modifier =
                Modifier.padding(20.dp)
        ) {

            Text(
                text = "ĐĂNG NHẬP",
                color = FloodTextPrimary,
                fontSize = 23.sp,
                fontWeight = FontWeight.Bold,
                fontFamily =
                    FontFamily.SansSerif
            )

            Spacer(
                modifier =
                    Modifier.height(4.dp)
            )

            Text(
                text =
                    "Đăng nhập để nhận cảnh báo và gửi yêu cầu cứu hộ.",
                color =
                    FloodTextSecondary,
                fontSize =
                    14.sp,
                lineHeight =
                    20.sp
            )

            Spacer(
                modifier =
                    Modifier.height(22.dp)
            )

            InputLabel(
                text = "EMAIL HOẶC SỐ ĐIỆN THOẠI"
            )

            Spacer(
                modifier =
                    Modifier.height(7.dp)
            )

            OutlinedTextField(
                value = uiState.identifier,

                onValueChange = onIdentifierChange,

                modifier = Modifier.fillMaxWidth(),

                placeholder = {
                    Text(
                        text = "Nhập email hoặc số điện thoại",
                        color = FloodTextMuted
                    )
                },

                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Email,
                        contentDescription = null,
                        tint = Color(0xFF7B909D)
                    )
                },

                singleLine = true,

                isError =
                    uiState.identifierError != null,

                keyboardOptions =
                    KeyboardOptions(
                        keyboardType = KeyboardType.Text
                    ),

                shape =
                    RoundedCornerShape(10.dp),

                colors =
                    floodTextFieldColors()
            )

            uiState.identifierError?.let {
                ErrorText(
                    text = it
                )
            }

            Spacer(
                modifier =
                    Modifier.height(17.dp)
            )

            InputLabel(
                text =
                    "MẬT KHẨU"
            )

            Spacer(
                modifier =
                    Modifier.height(7.dp)
            )

            OutlinedTextField(
                value =
                    uiState.password,

                onValueChange =
                    onPasswordChange,

                modifier =
                    Modifier.fillMaxWidth(),

                placeholder = {

                    Text(
                        text =
                            "••••••••",
                        color =
                            FloodTextMuted,
                        letterSpacing =
                            3.sp
                    )
                },

                leadingIcon = {

                    Icon(
                        imageVector =
                            Icons.Default.Lock,
                        contentDescription =
                            null,
                        tint =
                            Color(0xFF7B909D)
                    )
                },

                trailingIcon = {

                    IconButton(
                        onClick =
                            onPasswordVisibilityClick
                    ) {

                        Icon(
                            imageVector =
                                if (
                                    uiState.passwordVisible
                                ) {
                                    Icons.Default.VisibilityOff
                                } else {
                                    Icons.Default.Visibility
                                },

                            contentDescription =
                                if (
                                    uiState.passwordVisible
                                ) {
                                    "Ẩn mật khẩu"
                                } else {
                                    "Hiện mật khẩu"
                                },

                            tint =
                                Color(0xFF7B909D)
                        )
                    }
                },

                visualTransformation =
                    if (
                        uiState.passwordVisible
                    ) {

                        VisualTransformation.None

                    } else {

                        PasswordVisualTransformation()
                    },

                singleLine = true,

                isError =
                    uiState.passwordError != null,

                keyboardOptions =
                    KeyboardOptions(
                        keyboardType =
                            KeyboardType.Password
                    ),

                shape =
                    RoundedCornerShape(10.dp),

                colors =
                    floodTextFieldColors()
            )
            uiState.passwordError?.let {
                ErrorText(
                    text = it
                )
            }
            uiState.apiError?.let {

                Spacer(
                    modifier = Modifier.height(8.dp)
                )

                ErrorText(
                    text = it
                )
            }

            Spacer(
                modifier =
                    Modifier.height(7.dp)
            )

            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            LoginButton(
                isLoading =
                    uiState.isLoading,

                onClick =
                    onLoginClick
            )
        }
    }
}

@Composable
private fun InputLabel(
    text: String
) {
    Text(
        text = text,
        color = FloodTextSecondary,
        fontSize = 12.sp,
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.sp
    )
}

@Composable
private fun ErrorText(
    text: String
) {

    Spacer(
        modifier =
            Modifier.height(5.dp)
    )

    Text(
        text = text,
        color =
            FloodError,
        fontSize =
            12.sp
    )
}

@Composable
private fun floodTextFieldColors() =
    OutlinedTextFieldDefaults.colors(

        focusedContainerColor =
            FloodInput,

        unfocusedContainerColor =
            FloodInput,

        disabledContainerColor =
            FloodInput,

        errorContainerColor =
            FloodInput,

        focusedBorderColor =
            FloodCyan,

        unfocusedBorderColor =
            Color.Transparent,

        errorBorderColor =
            FloodError,

        focusedTextColor =
            Color.White,

        unfocusedTextColor =
            Color.White,

        errorTextColor =
            Color.White,

        cursorColor =
            FloodCyan,

        focusedLeadingIconColor =
            FloodCyan
    )

@Composable
private fun LoginButton(
    isLoading: Boolean,
    onClick: () -> Unit
) {
    AuthPrimaryButton(
        text = "ĐĂNG NHẬP",
        isLoading = isLoading,
        onClick = onClick
    )
}

@Composable
private fun RegisterSection(
    onRegisterClick: () -> Unit
) {

    Row(
        modifier =
            Modifier.fillMaxWidth(),
        horizontalArrangement =
            Arrangement.Center,
        verticalAlignment =
            Alignment.CenterVertically
    ) {

        Text(
            text =
                "Chưa có tài khoản? ",
            color =
                FloodTextSecondary,
            fontSize =
                14.sp
        )

        Text(
            text =
                "ĐĂNG KÝ NGAY →",
            color =
                FloodCyanLight,
            fontSize =
                14.sp,
            fontWeight =
                FontWeight.Bold,
            fontFamily =
                FontFamily.SansSerif,
            modifier =
                Modifier.clickable {
                    onRegisterClick()
                }
        )
    }
}

@Composable
private fun Emergency114Button(
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    AuthEmergencyButton(
        onClick = onClick,
        modifier = modifier
    )
}