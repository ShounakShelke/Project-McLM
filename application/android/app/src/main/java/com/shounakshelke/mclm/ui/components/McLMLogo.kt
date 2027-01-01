package com.shounakshelke.mclm.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.theme.MclmColors

/**
 * Exact vector recreation of `web/src/components/McLMLogo.tsx`, dynamically adapting
 * to Studio Dark, Dark E-Ink Paper, and General Light themes.
 */
@Composable
fun McLMLogo(
    modifier: Modifier = Modifier,
    hero: Boolean = false,
    width: Dp = if (hero) 96.dp else 44.dp
) {
    val p = MclmColors.current
    val height = width * (68f / 96f)

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(if (hero) 1.dp else 0.dp)
    ) {
        if (hero) {
            Text(
                text = "McLM",
                color = p.textPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 1.4.sp
            )
        }
        Canvas(modifier = Modifier.size(width = width, height = height)) {
            val sx = size.width / 96f
            val sy = size.height / 64f

            // Laptop screen frame
            drawRoundRect(
                color = p.elevated,
                topLeft = Offset(14f * sx, 2f * sy),
                size = Size(68f * sx, 40f * sy),
                cornerRadius = CornerRadius(5f * sx, 5f * sy)
            )
            drawRoundRect(
                color = p.textPrimary,
                topLeft = Offset(14f * sx, 2f * sy),
                size = Size(68f * sx, 40f * sy),
                cornerRadius = CornerRadius(5f * sx, 5f * sy),
                style = Stroke(width = 2.4f * sx)
            )

            // Paper sheet inside screen
            drawRoundRect(
                color = p.void,
                topLeft = Offset(21f * sx, 7.5f * sy),
                size = Size(54f * sx, 29f * sy),
                cornerRadius = CornerRadius(2.5f * sx, 2.5f * sy)
            )

            // Accent title bar
            drawRoundRect(
                color = p.accent,
                topLeft = Offset(25.5f * sx, 11.5f * sy),
                size = Size(25f * sx, 3.4f * sy),
                cornerRadius = CornerRadius(1.7f * sx, 1.7f * sy)
            )

            // Abstract / body text lines
            drawRoundRect(
                color = p.textPrimary.copy(alpha = 0.62f),
                topLeft = Offset(25.5f * sx, 17.5f * sy),
                size = Size(23f * sx, 2.1f * sy),
                cornerRadius = CornerRadius(1f * sx, 1f * sy)
            )
            drawRoundRect(
                color = p.textSecondary.copy(alpha = 0.58f),
                topLeft = Offset(25.5f * sx, 22f * sy),
                size = Size(19f * sx, 2.1f * sy),
                cornerRadius = CornerRadius(1f * sx, 1f * sy)
            )
            drawRoundRect(
                color = p.textSecondary.copy(alpha = 0.55f),
                topLeft = Offset(25.5f * sx, 26.5f * sy),
                size = Size(21f * sx, 2.1f * sy),
                cornerRadius = CornerRadius(1f * sx, 1f * sy)
            )
            drawRoundRect(
                color = p.textTertiary.copy(alpha = 0.65f),
                topLeft = Offset(25.5f * sx, 31f * sy),
                size = Size(14f * sx, 2.1f * sy),
                cornerRadius = CornerRadius(1f * sx, 1f * sy)
            )

            // Mini benchmark bars on paper (accent, warning, success)
            drawRoundRect(
                color = p.accent.copy(alpha = 0.80f),
                topLeft = Offset(53.5f * sx, 22f * sy),
                size = Size(4f * sx, 10.5f * sy),
                cornerRadius = CornerRadius(1.1f * sx, 1.1f * sy)
            )
            drawRoundRect(
                color = p.warning.copy(alpha = 0.92f),
                topLeft = Offset(59.5f * sx, 17f * sy),
                size = Size(4f * sx, 15.5f * sy),
                cornerRadius = CornerRadius(1.1f * sx, 1.1f * sy)
            )
            drawRoundRect(
                color = p.success,
                topLeft = Offset(65.5f * sx, 12.5f * sy),
                size = Size(4f * sx, 20f * sy),
                cornerRadius = CornerRadius(1.1f * sx, 1.1f * sy)
            )

            // Laptop base / keyboard deck
            drawRoundRect(
                color = p.textPrimary.copy(alpha = 0.92f),
                topLeft = Offset(6f * sx, 42.5f * sy),
                size = Size(84f * sx, 7.2f * sy),
                cornerRadius = CornerRadius(3.5f * sx, 3.5f * sy)
            )
            // Trackpad notch
            drawRoundRect(
                color = p.void.copy(alpha = 0.72f),
                topLeft = Offset(39f * sx, 43.2f * sy),
                size = Size(18f * sx, 2.3f * sy),
                cornerRadius = CornerRadius(1.2f * sx, 1.2f * sy)
            )

            // Three signature dots below (red, yellow, green)
            val dotY = 57.5f * sy
            val dotR = 3.2f * sx
            drawCircle(color = p.danger, radius = dotR, center = Offset(38f * sx, dotY))
            drawCircle(color = p.warning, radius = dotR, center = Offset(48f * sx, dotY))
            drawCircle(color = p.success, radius = dotR, center = Offset(58f * sx, dotY))
        }
    }
}
