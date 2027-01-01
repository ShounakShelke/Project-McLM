package com.shounakshelke.mclm.ui.pdf

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import com.shounakshelke.mclm.bridge.NativeDocMeta
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface

/**
 * PdfCraft-inspired native PDF reader shell:
 * - Tap-to-hide Liquid Glass top & bottom chrome
 * - Night / AMOLED Invert / Day modes
 * - Mobile Reading Mode (reflow typography) toggle
 * - Pinch-to-zoom Transformable gesture state + page scrubber
 */
@Composable
fun PdfReaderScreen(
    doc: NativeDocMeta?,
    onBack: () -> Unit
) {
    var barsVisible by remember { mutableStateOf(true) }
    var nightInvert by remember { mutableStateOf(true) }
    var readingMode by remember { mutableStateOf(false) }
    var pageIndex by remember { mutableIntStateOf(doc?.lastPageIndex ?: 0) }
    var scale by remember { mutableFloatStateOf(1f) }
    val pageCount = 12

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null
            ) { barsVisible = !barsVisible }
            .pointerInput(Unit) {
                detectTransformGestures { _, _, zoom, _ ->
                    scale = (scale * zoom).coerceIn(0.8f, 3.5f)
                }
            }
    ) {
        // Content viewport (tiles streamed from Rust `mclm-pdf` via ByteBuffer/Bitmap)
        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer(scaleX = scale, scaleY = scale)
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = doc?.title ?: "PDF Reader",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Text(
                    text = if (readingMode) {
                        "Mobile Reading Mode active — Source Serif 4 reflowed typography streamed from mclm-pdf::reflow."
                    } else {
                        "Page ${pageIndex + 1} of $pageCount · Tile engine ready (${if (nightInvert) "AMOLED Invert" else "Day"})."
                    },
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Top Liquid Glass Toolbar
        AnimatedVisibility(
            visible = barsVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(horizontal = 12.dp, vertical = 8.dp)
        ) {
            LiquidGlassSurface(shape = RoundedCornerShape(22.dp), modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                    Text(
                        text = doc?.title ?: "PDF",
                        style = MaterialTheme.typography.titleLarge,
                        maxLines = 1,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = { nightInvert = !nightInvert }) {
                        Icon(Icons.Rounded.Contrast, contentDescription = "Night Invert")
                    }
                    IconButton(onClick = { readingMode = !readingMode }) {
                        Icon(Icons.Rounded.MenuBook, contentDescription = "Reading Mode")
                    }
                }
            }
        }

        // Bottom Liquid Glass Page Scrubber Pill
        AnimatedVisibility(
            visible = barsVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            LiquidGlassSurface(shape = RoundedCornerShape(24.dp), modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Page ${pageIndex + 1} / $pageCount", style = MaterialTheme.typography.labelSmall)
                        Text("${(scale * 100).toInt()}%", style = MaterialTheme.typography.labelSmall)
                    }
                    Slider(
                        value = pageIndex.toFloat(),
                        onValueChange = { pageIndex = it.toInt() },
                        valueRange = 0f..(pageCount - 1).toFloat()
                    )
                }
            }
        }
    }
}
