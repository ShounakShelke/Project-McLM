package com.shounakshelke.mclm.ui.theme

import android.os.Build
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.viewmodel.ThemeMode

// Single-ink tokens from Project McLM design.md
private val AmoledDarkScheme = darkColorScheme(
    primary = Color(0xFF638CFF),
    onPrimary = Color(0xFF06070A),
    background = Color(0xFF000000),
    onBackground = Color(0xFFF5F5F7),
    surface = Color(0xFF0A0A0C),
    onSurface = Color(0xFFF5F5F7),
    surfaceVariant = Color(0xFF121216),
    onSurfaceVariant = Color(0xFF9BA3B5),
    outline = Color(0x1FFFFFFF)
)

private val EInkDarkScheme = darkColorScheme(
    primary = Color(0xFFD9D4C8),
    onPrimary = Color(0xFF141413),
    background = Color(0xFF141413),
    onBackground = Color(0xFFEBE6DC),
    surface = Color(0xFF1C1C1A),
    onSurface = Color(0xFFEBE6DC),
    surfaceVariant = Color(0xFF21201E),
    onSurfaceVariant = Color(0xFFACA79B),
    outline = Color(0x24EBE6DC)
)

private val LightSingleInkScheme = lightColorScheme(
    primary = Color(0xFFB7202E),
    onPrimary = Color(0xFFFFFFFF),
    background = Color(0xFFFAFAFB),
    onBackground = Color(0xFF0B0B0E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0B0B0E),
    surfaceVariant = Color(0xFFF2F2F5),
    onSurfaceVariant = Color(0xFF4B5563),
    outline = Color(0x1A000000)
)

val MclmTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        letterSpacing = (-0.5).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        letterSpacing = (-0.25).sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.Serif, // Reading Mode typography (Source Serif 4 slot)
        fontSize = 16.sp,
        lineHeight = 26.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace, // JetBrains Mono slot
        fontSize = 11.sp,
        letterSpacing = 0.6.sp
    )
)

@Composable
fun MclmTheme(
    themeMode: ThemeMode,
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val scheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            if (themeMode == ThemeMode.LIGHT) {
                val base = dynamicLightColorScheme(context)
                LightSingleInkScheme.copy(primary = base.primary)
            } else {
                val base = dynamicDarkColorScheme(context)
                AmoledDarkScheme.copy(primary = base.primary)
            }
        }
        themeMode == ThemeMode.LIGHT -> LightSingleInkScheme
        themeMode == ThemeMode.EINK -> EInkDarkScheme
        else -> AmoledDarkScheme
    }

    MaterialTheme(
        colorScheme = scheme,
        typography = MclmTypography,
        content = content
    )
}
