package com.example.floodguard.ui.screens.auth.register

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.floodguard.ui.components.FloodGuardEmblem
import com.example.floodguard.ui.components.AuthPrimaryButton
import com.example.floodguard.ui.components.AuthEmergencyButton
import com.example.floodguard.ui.screens.auth.openEmergencyDialer
import com.example.floodguard.ui.theme.StatusBarAppearance



private val FloodBackground =
    Color(0xFF061728)

private val FloodCard =
    Color(0xFF13283B)

private val FloodInput =
    Color(0xFF0C2032)

private val FloodCyan =
    Color(0xFF0CD8F3)

private val FloodLightCyan =
    Color(0xFFA9EDFF)

private val FloodText =
    Color(0xFFDCE8F5)

private val FloodSecondaryText =
    Color(0xFF96A7B5)

private val FloodError =
    Color(0xFFFF8A80)

@Composable
fun RegisterScreen(

    onBackClick: () -> Unit,

    onLoginClick: () -> Unit,

    onRegisterSuccess: () -> Unit,

    viewModel: RegisterViewModel = viewModel()
) {

    StatusBarAppearance(darkIcons = false)

    val state by
    viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(state.registerSuccess) {

        if (state.registerSuccess) {

            viewModel.resetSuccess()

            onRegisterSuccess()
        }
    }

    Scaffold(
        containerColor = FloodBackground
    ) { innerPadding ->

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(
                    rememberScrollState()
                )
                .padding(
                    horizontal = 20.dp
                )
        ) {

            Spacer(
                modifier =
                    Modifier.height(16.dp)
            )

            RegisterHeader(
                onBackClick = onBackClick
            )

            Spacer(
                modifier =
                    Modifier.height(8.dp)
            )

            FloodGuardBrand()

            Spacer(
                modifier =
                    Modifier.height(16.dp)
            )

            RegisterCard(

                state = state,

                viewModel = viewModel,

                onRegisterClick = {

                    viewModel.register()
                },

                onLoginClick =
                    onLoginClick
            )

            Spacer(
                modifier =
                    Modifier.height(16.dp)
            )

            DevelopmentInformationCard()

            Spacer(
                modifier =
                    Modifier.height(14.dp)
            )

            EmergencyCard()

            Spacer(
                modifier =
                    Modifier.height(24.dp)
            )

            Spacer(
                modifier =
                    Modifier.height(28.dp)
            )
        }
    }
}

@Composable
private fun RegisterHeader(
    onBackClick: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(onClick = onBackClick) {
            Icon(
                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                contentDescription = "Quay lại",
                tint = FloodText
            )
        }
    }
}

@Composable
private fun FloodGuardBrand() {
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        FloodGuardEmblem()

        Spacer(Modifier.height(12.dp))

        Text(
            text = "FLOODGUARD",
            modifier = Modifier.fillMaxWidth(),
            color = FloodText,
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
            color = FloodSecondaryText,
            fontSize = 14.sp,
            lineHeight = 20.sp,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun RegisterCard(

    state: RegisterUiState,

    viewModel: RegisterViewModel,

    onRegisterClick: () -> Unit,

    onLoginClick: () -> Unit
) {

    Surface(

        modifier =
            Modifier.fillMaxWidth(),

        color =
            FloodCard,

        shape =
            RoundedCornerShape(18.dp)
    ) {

        Column(

            modifier =
                Modifier.padding(20.dp)
        ) {

            Row(

                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.SpaceBetween,

                verticalAlignment =
                    Alignment.CenterVertically
            ) {

                Text(

                    text =
                        "ĐĂNG KÝ",

                    color =
                        FloodLightCyan,

                    fontSize =
                        23.sp,

                    fontWeight =
                        FontWeight.Bold
                )
            }

            Spacer(
                modifier =
                    Modifier.height(4.dp)
            )

            Text(
                text = "Tạo tài khoản.",
                color = FloodSecondaryText,
                fontSize = 14.sp
            )

            Spacer(
                modifier =
                    Modifier.height(20.dp)
            )

            RegisterTextField(

                label =
                    "HỌ VÀ TÊN",

                value =
                    state.fullName,

                onValueChange =
                    viewModel::onFullNameChange,

                placeholder =
                    "Nguyễn Văn A",

                icon =
                    Icons.Default.Person,

                error =
                    state.fullNameError
            )


            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            RegisterTextField(

                label =
                    "SỐ ĐIỆN THOẠI",

                value =
                    state.phone,

                onValueChange =
                    viewModel::onPhoneChange,

                placeholder =
                    "0912345678",

                icon =
                    Icons.Default.Phone,

                keyboardType =
                    KeyboardType.Phone,

                error =
                    state.phoneError
            )


            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            RegisterTextField(

                label =
                    "ĐỊA CHỈ EMAIL",

                value =
                    state.email,

                onValueChange =
                    viewModel::onEmailChange,

                placeholder =
                    "nguyenvana@gmail.com",

                icon =
                    Icons.Default.Email,

                keyboardType =
                    KeyboardType.Email,

                error =
                    state.emailError
            )


            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            RegisterPasswordField(

                label =
                    "MẬT KHẨU",

                value =
                    state.password,

                onValueChange =
                    viewModel::onPasswordChange,

                visible =
                    state.passwordVisible,

                onVisibilityClick =
                    viewModel::togglePasswordVisibility,

                error =
                    state.passwordError
            )


            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            RegisterPasswordField(

                label =
                    "XÁC NHẬN MẬT KHẨU",

                value =
                    state.confirmPassword,

                onValueChange =
                    viewModel::onConfirmPasswordChange,

                visible =
                    state.confirmPasswordVisible,

                onVisibilityClick =
                    viewModel::toggleConfirmPasswordVisibility,

                error =
                    state.confirmPasswordError
            )


            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            state.generalError?.let {

                Spacer(
                    modifier =
                        Modifier.height(8.dp)
                )

                Text(

                    text = it,

                    color =
                        FloodError,

                    fontSize =
                        12.sp
                )
            }


            Spacer(
                modifier =
                    Modifier.height(18.dp)
            )

            AuthPrimaryButton(
                text = "ĐĂNG KÝ TÀI KHOẢN",
                isLoading = state.isLoading,
                onClick = onRegisterClick
            )


            Spacer(
                modifier =
                    Modifier.height(13.dp)
            )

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
                        "Đã có tài khoản?",

                    color =
                        FloodSecondaryText,

                    fontSize =
                        14.sp
                )

                TextButton(

                    onClick =
                        onLoginClick,

                    contentPadding =
                        PaddingValues(
                            horizontal = 5.dp
                        )
                ) {

                    Text(

                        text =
                            "ĐĂNG NHẬP NGAY ›",

                        color =
                            FloodCyan,

                        fontWeight =
                            FontWeight.Bold,

                        fontSize =
                            13.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun RegisterTextField(

    label: String,

    value: String,

    onValueChange: (String) -> Unit,

    placeholder: String,

    icon: ImageVector,

    keyboardType: KeyboardType =
        KeyboardType.Text,

    error: String? = null
) {

    Column {

        Text(

            text =
                label,

            color =
                FloodText,

            fontSize =
                12.sp,

            fontWeight =
                FontWeight.Bold
        )

        Spacer(
            modifier =
                Modifier.height(6.dp)
        )

        OutlinedTextField(

            value =
                value,

            onValueChange =
                onValueChange,

            modifier =
                Modifier.fillMaxWidth(),

            singleLine =
                true,

            shape =
                RoundedCornerShape(12.dp),

            leadingIcon = {

                Icon(

                    imageVector =
                        icon,

                    contentDescription =
                        null,

                    tint =
                        FloodSecondaryText
                )
            },

            placeholder = {

                Text(

                    text =
                        placeholder,

                    color =
                        FloodSecondaryText
                )
            },

            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        keyboardType
                ),

            isError =
                error != null,

            colors =
                OutlinedTextFieldDefaults.colors(

                    focusedContainerColor =
                        FloodInput,

                    unfocusedContainerColor =
                        FloodInput,

                    focusedBorderColor =
                        FloodCyan,

                    unfocusedBorderColor =
                        Color.Transparent,

                    errorBorderColor =
                        FloodError,

                    errorTextColor =
                        FloodText,

                    errorContainerColor =
                        FloodInput,

                    cursorColor =
                        FloodCyan,

                    focusedTextColor =
                        FloodText,

                    unfocusedTextColor =
                        FloodText
                )
        )

        if (error != null) {

            Spacer(
                modifier =
                    Modifier.height(4.dp)
            )

            Text(

                text =
                    error,

                color =
                    FloodError,

                fontSize =
                    12.sp
            )
        }
    }
}

@Composable
private fun RegisterPasswordField(

    label: String,

    value: String,

    onValueChange: (String) -> Unit,

    visible: Boolean,

    onVisibilityClick: () -> Unit,

    error: String? = null
) {

    Column {

        Text(

            text =
                label,

            color =
                FloodText,

            fontSize =
                12.sp,

            fontWeight =
                FontWeight.Bold
        )

        Spacer(
            modifier =
                Modifier.height(6.dp)
        )

        OutlinedTextField(

            value =
                value,

            onValueChange =
                onValueChange,

            modifier =
                Modifier.fillMaxWidth(),

            singleLine =
                true,

            shape =
                RoundedCornerShape(12.dp),

            leadingIcon = {

                Icon(

                    imageVector =
                        Icons.Default.Lock,

                    contentDescription =
                        null,

                    tint =
                        FloodSecondaryText
                )
            },

            trailingIcon = {

                IconButton(

                    onClick =
                        onVisibilityClick
                ) {

                    Icon(

                        imageVector =
                            if (visible)
                                Icons.Default.VisibilityOff
                            else
                                Icons.Default.Visibility,

                        contentDescription =
                            if (visible)
                                "Ẩn mật khẩu"
                            else
                                "Hiện mật khẩu",

                        tint =
                            FloodSecondaryText
                    )
                }
            },

            visualTransformation =

                if (visible) {

                    VisualTransformation.None

                } else {

                    PasswordVisualTransformation()
                },

            keyboardOptions =
                KeyboardOptions(
                    keyboardType =
                        KeyboardType.Password
                ),

            isError =
                error != null,

            colors =
                OutlinedTextFieldDefaults.colors(

                    focusedContainerColor =
                        FloodInput,

                    unfocusedContainerColor =
                        FloodInput,

                    focusedBorderColor =
                        FloodCyan,

                    unfocusedBorderColor =
                        Color.Transparent,

                    errorBorderColor =
                        FloodError,

                    cursorColor =
                        FloodCyan,

                    focusedTextColor =
                        FloodText,

                    unfocusedTextColor =
                        FloodText
                )
        )

        if (error != null) {

            Spacer(
                modifier =
                    Modifier.height(4.dp)
            )

            Text(

                text =
                    error,

                color =
                    FloodError,

                fontSize =
                    12.sp
            )
        }
    }
}

@Composable
private fun DevelopmentInformationCard() {

    Surface(

        modifier =
            Modifier.fillMaxWidth(),

        color =
            Color(0xFF0D2234),

        shape =
            RoundedCornerShape(17.dp)
    ) {

        Column(

            modifier =
                Modifier.padding(16.dp)
        ) {

            Row(

                verticalAlignment =
                    Alignment.CenterVertically
            ) {

                Box(

                    modifier =
                        Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(
                                FloodCyan
                            )
                )

                Spacer(
                    modifier =
                        Modifier.width(8.dp)
                )

                Text(

                    text =
                        "THÔNG TIN TÀI KHOẢN",
                    color =
                        FloodLightCyan,

                    fontWeight =
                        FontWeight.Bold,

                    fontSize =
                        13.sp
                )
            }

            Spacer(
                modifier =
                    Modifier.height(12.dp)
            )

            Text(

                text =
                    "Thông tin tài khoản được dùng để hỗ trợ cảnh báo và xử lý yêu cầu SOS.",
                color =
                    FloodSecondaryText,

                fontSize =
                    13.sp,

                lineHeight =
                    20.sp
            )
        }
    }
}

@Composable
private fun EmergencyCard() {
    val context = LocalContext.current

    AuthEmergencyButton(
        onClick = {
            openEmergencyDialer(context)
        }
    )
}