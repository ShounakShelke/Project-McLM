package com.shounakshelke.mclm.ui.splash

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.components.GridBackdrop
import com.shounakshelke.mclm.ui.components.KineticText
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.LiveStatusDot
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.theme.MclmColors

@Composable
fun SplashScreen() {
    val p = MclmColors.current
    val pulse = rememberInfiniteTransition(label = "splashPulse")
    val shimmerScale by pulse.animateFloat(
        initialValue = 0.96f,
        targetValue = 1.03f,
        animationSpec = infiniteRepeatable(tween(750), RepeatMode.Reverse),
        label = "scale"
    )
    val shimmerAlpha by pulse.animateFloat(
        initialValue = 0.72f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(750), RepeatMode.Reverse),
        label = "alpha"
    )

    GridBackdrop {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                LiquidGlassSurface(
                    shape = RoundedCornerShape(28.dp),
                    modifier = Modifier
                        .scale(shimmerScale)
                        .alpha(shimmerAlpha)
                ) {
                    McLMLogo(
                        hero = true,
                        width = 104.dp,
                        modifier = Modifier.padding(horizontal = 24.dp, vertical = 18.dp)
                    )
                }
                Spacer(Modifier.height(22.dp))
                KineticText(
                    text = "Project McLM",
                    style = MaterialTheme.typography.headlineLarge
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "v3.2 · RUST · COMPOSE · SUPABASE",
                    style = MaterialTheme.typography.labelSmall,
                    color = p.textSecondary
                )
                Spacer(Modifier.height(14.dp))
                LiveStatusDot(color = p.accent, size = 8.dp)
                Spacer(Modifier.height(28.dp))
                Text(
                    text = "Made with ♥ by Shounak Shelke",
                    fontSize = 11.sp,
                    color = p.textTertiary
                )
            }
        }
    }
}
