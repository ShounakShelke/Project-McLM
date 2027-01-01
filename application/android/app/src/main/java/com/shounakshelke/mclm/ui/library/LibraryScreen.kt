package com.shounakshelke.mclm.ui.library

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.TextSnippet
import androidx.compose.material.icons.rounded.Visibility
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.bridge.NativeFolder
import com.shounakshelke.mclm.bridge.NativeLibraryDoc
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.formatBytesHuman
import com.shounakshelke.mclm.ui.research.EmptySectionCard
import com.shounakshelke.mclm.ui.research.FilterChipPill
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.MclmUiState

/**
 * View-Only mobile mirror of `web/src/components/HomeGalleryView.tsx`
 * (Library editing happens on desktop web only; mobile is strictly for reading & explanation).
 */
@Composable
fun LibraryScreen(
    state: MclmUiState,
    onSelectFolder: (String?) -> Unit,
    onOpenDoc: (NativeLibraryDoc) -> Unit
) {
    val p = MclmColors.current
    var query by remember { mutableStateOf("") }
    var typeFilter by remember { mutableStateOf<String?>(null) } // null | "pdf" | "docx" | "md"

    val folderMap = remember(state.folders) { state.folders.associateBy { it.id } }

    // Breadcrumb trail from root to activeFolderId
    val breadcrumbs = remember(state.activeFolderId, folderMap) {
        val trail = mutableListOf<NativeFolder>()
        var cursor = state.activeFolderId
        val guard = mutableSetOf<String>()
        while (cursor != null && guard.add(cursor)) {
            val f = folderMap[cursor] ?: break
            trail.add(f)
            cursor = f.parentId
        }
        trail.reversed()
    }

    val childFolders = remember(state.folders, state.activeFolderId, query) {
        val q = query.trim().lowercase()
        if (q.isNotEmpty()) emptyList()
        else state.folders.filter { it.parentId == state.activeFolderId }
    }

    val visibleDocs = remember(state.documents, state.activeFolderId, query, typeFilter) {
        val q = query.trim().lowercase()
        state.documents.filter { doc ->
            val matchesFolder = q.isNotEmpty() || doc.folderId == state.activeFolderId
            val matchesType = typeFilter == null || doc.fileType.equals(typeFilter, ignoreCase = true)
            val matchesQuery = q.isEmpty() ||
                doc.title.lowercase().contains(q) ||
                doc.filename.lowercase().contains(q) ||
                doc.summary.lowercase().contains(q) ||
                doc.contentText.lowercase().contains(q)
            matchesFolder && matchesType && matchesQuery
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 96.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // View-only notice banner matching mobile wrapper mandate
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(p.accentSoft)
                    .border(1.dp, p.accent.copy(alpha = 0.28f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Icon(Icons.Rounded.Visibility, null, tint = p.accent, modifier = Modifier.size(14.dp))
                Text(
                    "View-Only Reader on Mobile · Edit library on desktop web",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = p.textPrimary
                )
            }
        }

        // Breadcrumb bar
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (state.activeFolderId == null) p.accentSoft else p.elevated)
                        .border(1.dp, p.border, RoundedCornerShape(8.dp))
                        .clickable { onSelectFolder(null) }
                        .padding(horizontal = 9.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(Icons.Rounded.Home, null, tint = p.accent, modifier = Modifier.size(13.dp))
                    Text("Library", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = p.textPrimary)
                }
                breadcrumbs.forEach { folder ->
                    Icon(Icons.Rounded.ChevronRight, null, tint = p.textTertiary, modifier = Modifier.size(16.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (folder.id == state.activeFolderId) p.accentSoft else p.elevated)
                            .border(1.dp, p.border, RoundedCornerShape(8.dp))
                            .clickable { onSelectFolder(folder.id) }
                            .padding(horizontal = 9.dp, vertical = 5.dp)
                    ) {
                        Text(folder.name, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = p.textPrimary)
                    }
                }
            }
        }

        // Search + File type filters
        item {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Search PDFs, DOCX, DOCM & Markdown…", fontSize = 12.5.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = p.textTertiary) },
                trailingIcon = {
                    if (query.isNotEmpty()) {
                        IconButton(onClick = { query = "" }) {
                            Icon(Icons.Rounded.Close, "Clear", tint = p.textSecondary)
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChipPill(typeFilter == null, "All (${state.documents.size})") { typeFilter = null }
                FilterChipPill(typeFilter == "pdf", "PDF") { typeFilter = if (typeFilter == "pdf") null else "pdf" }
                FilterChipPill(typeFilter == "docx", "DOCX / DOCM") { typeFilter = if (typeFilter == "docx") null else "docx" }
                FilterChipPill(typeFilter == "md", "Markdown") { typeFilter = if (typeFilter == "md") null else "md" }
            }
        }

        // Subfolders
        if (childFolders.isNotEmpty()) {
            item {
                Text(
                    "FOLDERS",
                    style = MaterialTheme.typography.labelSmall,
                    color = p.textTertiary,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            items(childFolders, key = { "folder-${it.id}" }) { folder ->
                val docCount = state.documents.count { it.folderId == folder.id }
                val subCount = state.folders.count { it.parentId == folder.id }
                LiquidGlassSurface(
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectFolder(folder.id) }
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(13.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(11.dp))
                                .background(p.warning.copy(alpha = 0.14f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Rounded.Folder, null, tint = p.warning, modifier = Modifier.size(22.dp))
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(folder.name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = p.textPrimary)
                            Text(
                                "${folder.category} · $docCount docs${if (subCount > 0) " · $subCount subfolders" else ""}",
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.sp,
                                color = p.textSecondary
                            )
                        }
                        Icon(Icons.Rounded.ChevronRight, null, tint = p.textTertiary)
                    }
                }
            }
        }

        // Documents
        item {
            Text(
                if (query.isNotBlank()) "SEARCH RESULTS (${visibleDocs.size})" else "DOCUMENTS (${visibleDocs.size})",
                style = MaterialTheme.typography.labelSmall,
                color = p.textTertiary,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        if (visibleDocs.isEmpty()) {
            item {
                EmptySectionCard(
                    title = if (state.syncing) "Syncing Library…" else "No documents here",
                    subtitle = "Tap Sync in the top bar to fetch live Supabase folders & documents."
                )
            }
        } else {
            items(visibleDocs, key = { it.id }) { doc ->
                LibraryDocCard(doc = doc, onClick = { onOpenDoc(doc) })
            }
        }
    }
}

@Composable
private fun LibraryDocCard(
    doc: NativeLibraryDoc,
    onClick: () -> Unit
) {
    val p = MclmColors.current
    val (icon, badgeColor, label) = when {
        doc.fileType.equals("pdf", true) -> Triple(Icons.Rounded.PictureAsPdf, p.danger, "PDF")
        doc.fileType.equals("docx", true) -> {
            val ext = doc.filename.substringAfterLast('.', "docx").uppercase()
            Triple(Icons.Rounded.Description, p.accent, ext)
        }
        else -> Triple(Icons.Rounded.TextSnippet, p.success, "MD")
    }
    val cached = !doc.localPath.isNullOrBlank()

    LiquidGlassSurface(
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(13.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(badgeColor.copy(alpha = 0.14f))
                    .border(1.dp, badgeColor.copy(alpha = 0.30f), RoundedCornerShape(11.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, null, tint = badgeColor, modifier = Modifier.size(21.dp))
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        label,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = badgeColor
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (cached) {
                            Icon(Icons.Rounded.OfflinePin, "Cached offline", tint = p.success, modifier = Modifier.size(13.dp))
                        }
                        Icon(
                            if (doc.isPublic) Icons.Rounded.Public else Icons.Rounded.Lock,
                            if (doc.isPublic) "Public" else "Private",
                            tint = if (doc.isPublic) p.textTertiary else p.warning,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            formatBytesHuman(doc.fileSizeBytes),
                            fontFamily = FontFamily.Monospace,
                            fontSize = 9.5.sp,
                            color = p.textTertiary
                        )
                    }
                }
                Text(
                    doc.title.ifBlank { doc.filename },
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = p.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                if (doc.summary.isNotBlank()) {
                    Text(
                        doc.summary,
                        fontSize = 11.5.sp,
                        lineHeight = 16.sp,
                        color = p.textSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}
