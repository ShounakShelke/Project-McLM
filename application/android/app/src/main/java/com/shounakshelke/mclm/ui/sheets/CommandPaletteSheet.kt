package com.shounakshelke.mclm.ui.sheets

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FolderCopy
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.bridge.NativeLibraryDoc
import com.shounakshelke.mclm.bridge.NativePaper
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.AppTab
import com.shounakshelke.mclm.viewmodel.MclmUiState

private data class PaletteAction(
    val id: String,
    val group: String,
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    val onSelect: () -> Unit
)

/**
 * Mirror of `web/src/components/ui/CommandPalette.tsx`
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommandPaletteSheet(
    state: MclmUiState,
    onDismiss: () -> Unit,
    onSelectTab: (AppTab) -> Unit,
    onOpenPaper: (NativePaper) -> Unit,
    onOpenDoc: (NativeLibraryDoc) -> Unit,
    onSync: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val p = MclmColors.current
    var query by remember { mutableStateOf("") }

    val items = remember(query, state.papers, state.documents, state.surveys) {
        val q = query.trim().lowercase()
        val all = buildList {
            add(PaletteAction("nav-research", "Workspace", "Go to Research", "${state.papers.size} papers · ${state.surveys.size} surveys", Icons.Rounded.Science) { onSelectTab(AppTab.RESEARCH); onDismiss() })
            add(PaletteAction("nav-library", "Workspace", "Go to Library", "${state.documents.size} documents (PDF, DOCX, MD)", Icons.Rounded.FolderCopy) { onSelectTab(AppTab.LIBRARY); onDismiss() })
            add(PaletteAction("act-sync", "Actions", "Sync with Supabase", "Pull live tracks, papers, surveys & library", Icons.Rounded.Refresh) { onSync(); onDismiss() })
            add(PaletteAction("act-4b", "Actions", "Open 4B-Instruct", "Stats, 3-theme switch, backup & account", Icons.Rounded.Settings) { onDismiss(); onOpenSettings() })
            state.papers.forEach { paper ->
                add(PaletteAction("paper-${paper.id}", "Papers", "${if (paper.code.isNotBlank()) "${paper.code} · " else ""}${paper.title}", "${paper.status}${if (paper.targetVenue.isNotBlank()) " · ${paper.targetVenue}" else ""}", Icons.Rounded.Science) { onOpenPaper(paper) })
            }
            state.documents.forEach { doc ->
                add(PaletteAction("doc-${doc.id}", "Library Docs", doc.title.ifBlank { doc.filename }, "${doc.fileType.uppercase()} · ${doc.filename}", Icons.Rounded.Description) { onOpenDoc(doc) })
            }
        }
        if (q.isEmpty()) all.take(18)
        else all.filter {
            it.title.lowercase().contains(q) || it.subtitle.lowercase().contains(q) || it.group.lowercase().contains(q)
        }.take(24)
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = p.popoverBg
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                McLMLogo(width = 30.dp)
                Text("Command Search", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = p.textPrimary)
            }
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Jump to papers, PDFs, DOCX, surveys, actions…", fontSize = 12.5.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = p.accent) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
            HorizontalDivider(color = p.border)
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 380.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                items(items, key = { it.id }) { item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { item.onSelect() }
                            .padding(horizontal = 10.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(item.icon, null, tint = p.accent, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(item.title, color = p.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(item.subtitle, color = p.textSecondary, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text(item.group.uppercase(), fontFamily = FontFamily.Monospace, fontSize = 9.sp, color = p.textTertiary)
                    }
                }
            }
        }
    }
}
