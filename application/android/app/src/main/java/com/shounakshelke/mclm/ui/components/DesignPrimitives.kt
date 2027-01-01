package com.shounakshelke.mclm.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.FolderCopy
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.AppTab
import com.shounakshelke.mclm.viewmodel.ThemeMode

/**
 * Exact subtle grid + top radial glow backdrop matching web/src/index.css.
 */
@Composable
fun GridBackdrop(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    val p = MclmColors.current
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(p.void)
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(p.heroRadial, Color.Transparent),
                    center = Offset(size.width * 0.5f, 0f),
                    radius = size.width.coerceAtLeast(600f) * 0.9f
                )
            )
            val step = 30.dp.toPx()
            var x = 0f
            while (x < size.width) {
                drawLine(p.gridLine, Offset(x, 0f), Offset(x, size.height), strokeWidth = 1f)
                x += step
            }
            var y = 0f
            while (y < size.height) {
                drawLine(p.gridLine, Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
                y += step
            }
        }
        content()
    }
}

/**
 * Liquid Glass Surface (design.md #24): translucent tint + 1dp specular inner border.
 */
@Composable
fun LiquidGlassSurface(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(20.dp),
    solidElevated: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    val p = MclmColors.current
    val fill = if (solidElevated) p.elevated else p.glass
    val borderBrush = Brush.verticalGradient(
        colors = listOf(p.specular, p.border)
    )
    Box(
        modifier = modifier
            .clip(shape)
            .background(fill)
            .border(width = 1.dp, brush = borderBrush, shape = shape),
        content = content
    )
}

/**
 * Live Status Dot (design.md #11)
 */
@Composable
fun LiveStatusDot(
    color: Color = MclmColors.current.success,
    size: Dp = 7.dp
) {
    val pulse = rememberInfiniteTransition(label = "liveDot")
    val alpha by pulse.animateFloat(
        initialValue = 0.45f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
        label = "dotAlpha"
    )
    Box(
        modifier = Modifier
            .size(size)
            .alpha(alpha)
            .clip(CircleShape)
            .background(color)
    )
}

/**
 * Toggle Squash (design.md #15)
 */
@Composable
fun SquashToggle(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    val haptic = LocalHapticFeedback.current
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()

    val thumbOffset: Dp by animateDpAsState(
        targetValue = if (checked) 24.dp else 2.dp,
        animationSpec = spring(dampingRatio = 0.52f, stiffness = 480f),
        label = "squashOffset"
    )
    val scaleX by animateFloatAsState(
        targetValue = if (pressed) 1.28f else 1f,
        animationSpec = spring(dampingRatio = 0.52f, stiffness = 480f),
        label = "squashX"
    )
    val scaleY by animateFloatAsState(
        targetValue = if (pressed) 0.82f else 1f,
        animationSpec = spring(dampingRatio = 0.52f, stiffness = 480f),
        label = "squashY"
    )

    val trackColor = if (checked) p.accent.copy(alpha = 0.28f) else p.base

    Box(
        modifier = modifier
            .size(width = 52.dp, height = 40.dp)
            .clickable(interactionSource = interaction, indication = null) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                onCheckedChange(!checked)
            },
        contentAlignment = Alignment.CenterStart
    ) {
        Box(
            modifier = Modifier
                .width(52.dp)
                .height(30.dp)
                .clip(CircleShape)
                .background(trackColor)
                .border(1.dp, p.border, CircleShape)
        ) {
            Box(
                modifier = Modifier
                    .offset(x = thumbOffset, y = 2.dp)
                    .size(26.dp)
                    .graphicsLayer {
                        this.scaleX = scaleX
                        this.scaleY = scaleY
                    }
                    .clip(CircleShape)
                    .background(if (checked) p.accent else p.textSecondary)
            )
        }
    }
}

/**
 * Kinetic Typography (design.md #13)
 */
@Composable
fun KineticText(
    text: String,
    style: TextStyle,
    modifier: Modifier = Modifier,
    color: Color = MclmColors.current.textPrimary
) {
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(text) { visible = true }

    val alpha by animateFloatAsState(
        targetValue = if (visible) 1f else 0f,
        animationSpec = tween(durationMillis = 480),
        label = "kineticAlpha"
    )
    val spacing by animateFloatAsState(
        targetValue = if (visible) -0.35f else 4f,
        animationSpec = spring(dampingRatio = 0.72f, stiffness = 220f),
        label = "kineticSpacing"
    )

    Text(
        text = text,
        style = style.copy(letterSpacing = spacing.sp),
        color = color,
        modifier = modifier.alpha(alpha)
    )
}

/**
 * Mini Bento Card matching LoginPage.tsx
 */
@Composable
fun BentoCard(
    label: String,
    value: String,
    hint: String,
    accentColor: Color,
    icon: ImageVector,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    LiquidGlassSurface(shape = RoundedCornerShape(16.dp), modifier = modifier) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = label.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = p.textTertiary
                )
                Icon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = accentColor,
                    modifier = Modifier.size(15.dp)
                )
            }
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium,
                color = p.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = hint,
                fontSize = 10.5.sp,
                color = p.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * 3-Way Theme Cycle Button matching Navbar.tsx (Dark → E-Ink → Light → Dark)
 */
@Composable
fun ThemeCycleButton(
    themeMode: ThemeMode,
    onCycle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    val icon = when (themeMode) {
        ThemeMode.DARK -> Icons.Rounded.DarkMode
        ThemeMode.EINK -> Icons.Rounded.Contrast
        ThemeMode.LIGHT -> Icons.Rounded.LightMode
    }
    Box(
        modifier = modifier
            .size(38.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(p.base)
            .border(1.dp, p.border, RoundedCornerShape(12.dp))
            .clickable { onCycle() },
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = "Cycle Theme (${themeMode.label})",
            tint = p.accent,
            modifier = Modifier.size(18.dp)
        )
    }
}

/**
 * Compact Top Chrome Bar mirroring `web/src/components/Navbar.tsx`
 */
@Composable
fun MclmTopBar(
    isAdmin: Boolean,
    syncing: Boolean,
    themeMode: ThemeMode,
    onHomeClick: () -> Unit,
    onSync: () -> Unit,
    onOpenCommand: () -> Unit,
    onOpenSettings: () -> Unit,
    onCycleTheme: () -> Unit
) {
    val p = MclmColors.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(p.popoverBg)
            .statusBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            // Left: Logo + Brand + Role chip
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .clickable { onHomeClick() }
                    .padding(end = 6.dp)
            ) {
                McLMLogo(width = 36.dp)
                Column {
                    Text(
                        text = "Project McLM",
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        color = p.textPrimary,
                        maxLines = 1
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(
                            imageVector = if (isAdmin) Icons.Rounded.Shield else Icons.Rounded.Person,
                            contentDescription = null,
                            tint = if (isAdmin) p.accent else p.textTertiary,
                            modifier = Modifier.size(10.dp)
                        )
                        Text(
                            text = if (isAdmin) "Shounak · Admin" else "Guest · Read-Only",
                            fontSize = 9.5.sp,
                            fontFamily = FontFamily.Monospace,
                            color = if (isAdmin) p.accent else p.textSecondary
                        )
                    }
                }
            }

            // Right action cluster: Sync, Command, 4B-Instruct, Theme Cycle
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(p.base)
                        .border(1.dp, p.border, RoundedCornerShape(11.dp))
                        .clickable(enabled = !syncing) { onSync() },
                    contentAlignment = Alignment.Center
                ) {
                    if (syncing) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = p.accent
                        )
                    } else {
                        Icon(
                            Icons.Rounded.Refresh,
                            contentDescription = "Sync Supabase",
                            tint = p.textSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(p.base)
                        .border(1.dp, p.border, RoundedCornerShape(11.dp))
                        .clickable { onOpenCommand() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Rounded.Search,
                        contentDescription = "Command Search",
                        tint = p.textSecondary,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(p.base)
                        .border(1.dp, p.border, RoundedCornerShape(11.dp))
                        .clickable { onOpenSettings() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Rounded.Settings,
                        contentDescription = "4B-Instruct",
                        tint = p.accent,
                        modifier = Modifier.size(18.dp)
                    )
                }
                ThemeCycleButton(themeMode = themeMode, onCycle = onCycleTheme)
            }
        }

        // Sync shimmer rail matching Navbar.tsx
        if (syncing) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.dp)
                    .background(
                        Brush.horizontalGradient(
                            listOf(Color.Transparent, p.accent, p.success, Color.Transparent)
                        )
                    )
            )
        } else {
            HorizontalDivider(thickness = 1.dp, color = p.border)
        }
    }
}

/**
 * Floating 2-tab Mobile Bottom Dock mirroring `web/src/components/Navbar.tsx` exactly:
 *   Research (Tracks & Surveys)  |  Library (Folders, PDF, DOCX, MD)
 */
@Composable
fun FloatingBottomDock(
    activeTab: AppTab,
    onSelectTab: (AppTab) -> Unit,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    LiquidGlassSurface(
        shape = RoundedCornerShape(22.dp),
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 10.dp)
            .height(58.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            DockPillItem(
                selected = activeTab == AppTab.RESEARCH,
                label = "Research",
                icon = Icons.Rounded.Science,
                onClick = { onSelectTab(AppTab.RESEARCH) },
                modifier = Modifier.weight(1f)
            )
            DockPillItem(
                selected = activeTab == AppTab.LIBRARY,
                label = "Library",
                icon = Icons.Rounded.FolderCopy,
                onClick = { onSelectTab(AppTab.LIBRARY) },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun DockPillItem(
    selected: Boolean,
    label: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    val bg by animateColorAsState(if (selected) p.accent else Color.Transparent, label = "dockBg")
    val fg by animateColorAsState(if (selected) p.onAccent else p.textSecondary, label = "dockFg")

    Row(
        modifier = modifier
            .height(46.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(bg)
            .clickable { onClick() },
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(7.dp))
        Text(
            text = label,
            color = fg,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp
        )
    }
}

/**
 * Simple native Markdown/note renderer for Paper Detail notes & Survey takeaways.
 */
@Composable
fun MarkdownNotesBlock(
    text: String,
    textColor: Color = MclmColors.current.textPrimary,
    mutedColor: Color = MclmColors.current.textSecondary,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    val lines = remember(text) { text.replace("\r\n", "\n").lines() }
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        for (raw in lines) {
            val line = raw.trim()
            if (line.isEmpty()) continue
            when {
                line.startsWith("### ") -> Text(
                    line.removePrefix("### "),
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = textColor
                )
                line.startsWith("## ") -> Text(
                    line.removePrefix("## "),
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.5.sp,
                    color = textColor
                )
                line.startsWith("# ") -> Text(
                    line.removePrefix("# "),
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 17.sp,
                    color = textColor
                )
                line.startsWith("- ") || line.startsWith("* ") -> Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("•", color = p.accent, fontWeight = FontWeight.Bold, fontSize = 13.5.sp)
                    Text(
                        line.drop(2).replace("**", ""),
                        color = mutedColor,
                        fontSize = 13.5.sp,
                        lineHeight = 20.sp
                    )
                }
                line.startsWith("> ") -> Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(p.base)
                        .border(1.dp, p.border, RoundedCornerShape(8.dp))
                        .padding(horizontal = 10.dp, vertical = 7.dp)
                ) {
                    Text(
                        line.removePrefix("> ").replace("**", ""),
                        color = mutedColor,
                        fontSize = 13.sp,
                        lineHeight = 19.sp
                    )
                }
                else -> Text(
                    line.replace("**", "").replace("`", ""),
                    color = mutedColor,
                    fontSize = 13.5.sp,
                    lineHeight = 20.sp
                )
            }
        }
    }
}

fun formatBytesHuman(bytes: Long): String {
    if (bytes <= 0L) return "0 B"
    val units = arrayOf("B", "KB", "MB", "GB")
    var value = bytes.toDouble()
    var idx = 0
    while (value >= 1024.0 && idx < units.lastIndex) {
        value /= 1024.0
        idx++
    }
    return if (idx == 0) "$bytes B" else String.format("%.1f %s", value, units[idx])
}
