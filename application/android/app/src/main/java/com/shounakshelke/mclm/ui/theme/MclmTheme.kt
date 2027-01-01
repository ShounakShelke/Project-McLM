package com.shounakshelke.mclm.ui.theme

import android.os.Build
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.viewmodel.ThemeMode

/**
 * Exact 3-theme design tokens ported 1:1 from web/src/index.css & design.md:
 *   - Studio Dark (`dark`): #06070A / #0B0D13 / #12151F + Cobalt #638CFF
 *   - Dark E-Ink Paper (`eink`): #141413 / #1A1A18 / #21201E + Warm Parchment #D9D4C8
 *   - General Light (`light`): #F6F7FA / #EEF0F5 / #FFFFFF + Classic Crimson #B7202E
 */
@Immutable
data class MclmPalette(
    val void: Color,
    val base: Color,
    val elevated: Color,
    val glass: Color,
    val popoverBg: Color,
    val border: Color,
    val specular: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textTertiary: Color,
    val accent: Color,
    val onAccent: Color,
    val accentSoft: Color,
    val success: Color,
    val warning: Color,
    val danger: Color,
    val gridLine: Color,
    val heroRadial: Color,
    val isDark: Boolean
)

val StudioDarkPalette = MclmPalette(
    void = Color(0xFF06070A),
    base = Color(0xFF0B0D13),
    elevated = Color(0xFF12151F),
    glass = Color(0xD912151F),
    popoverBg = Color(0xFA0B0D13),
    border = Color(0x17FFFFFF),
    specular = Color(0x28FFFFFF),
    textPrimary = Color(0xFFF4F6FB),
    textSecondary = Color(0xFF9BA3B5),
    textTertiary = Color(0xFF667085),
    accent = Color(0xFF638CFF),
    onAccent = Color(0xFF06070A),
    accentSoft = Color(0x24638CFF),
    success = Color(0xFF34D399),
    warning = Color(0xFFFBBF24),
    danger = Color(0xFFFB7185),
    gridLine = Color(0x09F4F6FB),
    heroRadial = Color(0x22638CFF),
    isDark = true
)

val EInkPaperPalette = MclmPalette(
    void = Color(0xFF141413),
    base = Color(0xFF1A1A18),
    elevated = Color(0xFF21201E),
    glass = Color(0xE61C1C1A),
    popoverBg = Color(0xFA1C1C1A),
    border = Color(0x22EBE6DC),
    specular = Color(0x24EBE6DC),
    textPrimary = Color(0xFFEBE6DC),
    textSecondary = Color(0xFFACA79B),
    textTertiary = Color(0xFF847F75),
    accent = Color(0xFFD9D4C8),
    onAccent = Color(0xFF141413),
    accentSoft = Color(0x22D9D4C8),
    success = Color(0xFF8FB39B),
    warning = Color(0xFFC7926A),
    danger = Color(0xFFD98276),
    gridLine = Color(0x0CEBE6DC),
    heroRadial = Color(0x14C7926A),
    isDark = true
)

val GeneralLightPalette = MclmPalette(
    void = Color(0xFFF6F7FA),
    base = Color(0xFFEEF0F5),
    elevated = Color(0xFFFFFFFF),
    glass = Color(0xDBFFFFFF),
    popoverBg = Color(0xFAFFFFFF),
    border = Color(0x180F172A),
    specular = Color(0xEBFFFFFF),
    textPrimary = Color(0xFF111827),
    textSecondary = Color(0xFF4B5563),
    textTertiary = Color(0xFF6B7280),
    accent = Color(0xFFB7202E),
    onAccent = Color(0xFFFFFFFF),
    accentSoft = Color(0x1AB7202E),
    success = Color(0xFF047857),
    warning = Color(0xFFB45309),
    danger = Color(0xFFDC2626),
    gridLine = Color(0x0B0F172A),
    heroRadial = Color(0x14B7202E),
    isDark = false
)

val LocalMclmPalette = staticCompositionLocalOf { StudioDarkPalette }

object MclmColors {
    val current: MclmPalette
        @Composable get() = LocalMclmPalette.current
}

val MclmTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 26.sp,
        letterSpacing = (-0.5).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        letterSpacing = (-0.25).sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        letterSpacing = (-0.1).sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = 13.5.sp,
        lineHeight = 19.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontSize = 16.sp,
        lineHeight = 25.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontSize = 10.5.sp,
        letterSpacing = 0.4.sp
    )
)

@Composable
fun MclmTheme(
    themeMode: ThemeMode,
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val basePalette = when (themeMode) {
        ThemeMode.LIGHT -> GeneralLightPalette
        ThemeMode.EINK -> EInkPaperPalette
        ThemeMode.DARK -> StudioDarkPalette
    }
    val palette = if (dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val accent = if (themeMode == ThemeMode.LIGHT) {
            dynamicLightColorScheme(context).primary
        } else {
            dynamicDarkColorScheme(context).primary
        }
        basePalette.copy(accent = accent, accentSoft = accent.copy(alpha = 0.16f))
    } else {
        basePalette
    }

    val colorScheme = if (palette.isDark) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = palette.onAccent,
            background = palette.void,
            onBackground = palette.textPrimary,
            surface = palette.elevated,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.base,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border,
            error = palette.danger
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = palette.onAccent,
            background = palette.void,
            onBackground = palette.textPrimary,
            surface = palette.elevated,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.base,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border,
            error = palette.danger
        )
    }

    CompositionLocalProvider(LocalMclmPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = MclmTypography,
            content = content
        )
    }
}
