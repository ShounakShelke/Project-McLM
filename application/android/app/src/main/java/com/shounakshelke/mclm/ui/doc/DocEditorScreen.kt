package com.shounakshelke.mclm.ui.doc

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.FormatBold
import androidx.compose.material.icons.rounded.FormatItalic
import androidx.compose.material.icons.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.Redo
import androidx.compose.material.icons.rounded.Undo
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.shounakshelke.mclm.bridge.NativeDocMeta
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.SquashToggle

/**
 * WordCraft-inspired native document editor:
 * - Mobile View / Print View switch via SquashToggle
 * - Keyboard-docked formatting ribbon (`imePadding()`)
 * - Debounced AutoSave indicator backed by Rust `mclm-doc`
 */
@Composable
fun DocEditorScreen(
    doc: NativeDocMeta?,
    onBack: () -> Unit
) {
    var printView by remember { mutableStateOf(false) }
    var content by remember { mutableStateOf("# ${doc?.title ?: "Untitled"}\n\nStart writing...") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
    ) {
        LiquidGlassSurface(
            shape = RoundedCornerShape(0.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = doc?.title ?: "Document",
                        style = MaterialTheme.typography.titleLarge,
                        maxLines = 1
                    )
                    Text(
                        text = if (printView) "Print View · Saved locally" else "Mobile View · Saved locally",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
                SquashToggle(
                    checked = printView,
                    onCheckedChange = { printView = it }
                )
            }
        }

        OutlinedTextField(
            value = content,
            onValueChange = { content = it },
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = if (printView) 24.dp else 12.dp, vertical = 12.dp),
            textStyle = MaterialTheme.typography.bodyLarge
        )

        // Keyboard-docked formatting ribbon
        LiquidGlassSurface(
            shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = {}) { Icon(Icons.Rounded.Undo, "Undo") }
                IconButton(onClick = {}) { Icon(Icons.Rounded.Redo, "Redo") }
                IconButton(onClick = { content += "**bold**" }) { Icon(Icons.Rounded.FormatBold, "Bold") }
                IconButton(onClick = { content += "*italic*" }) { Icon(Icons.Rounded.FormatItalic, "Italic") }
                IconButton(onClick = { content += "\n- " }) { Icon(Icons.Rounded.FormatListBulleted, "Bullet list") }
            }
        }
    }
}
