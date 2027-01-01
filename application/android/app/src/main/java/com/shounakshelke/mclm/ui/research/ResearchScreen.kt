package com.shounakshelke.mclm.ui.research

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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Search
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.bridge.NativePaper
import com.shounakshelke.mclm.bridge.NativeSurvey
import com.shounakshelke.mclm.bridge.NativeTrack
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.MclmUiState
import com.shounakshelke.mclm.viewmodel.ResearchSubTab

@Composable
fun ResearchScreen(
    state: MclmUiState,
    onSubTabChange: (ResearchSubTab) -> Unit,
    onOpenPaper: (NativePaper) -> Unit,
    onOpenUrl: (String) -> Unit
) {
    val p = MclmColors.current
    var query by remember { mutableStateOf("") }
    var selectedTrackId by remember { mutableStateOf<String?>(null) }
    var selectedStatus by remember { mutableStateOf<String?>(null) }

    val trackMap = remember(state.tracks) { state.tracks.associateBy { it.id } }

    val filteredPapers = remember(state.papers, query, selectedTrackId, selectedStatus) {
        val q = query.trim().lowercase()
        state.papers.filter { paper ->
            (selectedTrackId == null || paper.trackId == selectedTrackId) &&
                (selectedStatus == null || paper.status == selectedStatus) &&
                (q.isEmpty() ||
                    paper.title.lowercase().contains(q) ||
                    paper.code.lowercase().contains(q) ||
                    paper.targetVenue.lowercase().contains(q) ||
                    paper.benchmarkName.lowercase().contains(q) ||
                    paper.datasetNotes.lowercase().contains(q) ||
                    paper.methodologyNotes.lowercase().contains(q))
        }
    }

    val filteredSurveys = remember(state.surveys, query, selectedTrackId, selectedStatus) {
        val q = query.trim().lowercase()
        state.surveys.filter { sv ->
            (selectedTrackId == null || sv.trackId == selectedTrackId) &&
                (selectedStatus == null || sv.status == selectedStatus) &&
                (q.isEmpty() ||
                    sv.title.lowercase().contains(q) ||
                    sv.zoteroKey.lowercase().contains(q) ||
                    sv.takeaways.lowercase().contains(q))
        }
    }

    val statuses = if (state.researchSubTab == ResearchSubTab.TRACKS) {
        listOf("Literature Review", "Resurrecting Baseline", "Modifying", "Writing", "Submitted")
    } else {
        listOf("To Read", "Reading", "Summarized")
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 96.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Sub-tab pill bar: Tracks & Papers | Surveys
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(15.dp))
                    .background(p.base)
                    .border(1.dp, p.border, RoundedCornerShape(15.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                SubTabPill(
                    selected = state.researchSubTab == ResearchSubTab.TRACKS,
                    label = "Tracks & Papers (${state.papers.size})",
                    icon = Icons.Rounded.Science,
                    onClick = {
                        selectedStatus = null
                        onSubTabChange(ResearchSubTab.TRACKS)
                    },
                    modifier = Modifier.weight(1f)
                )
                SubTabPill(
                    selected = state.researchSubTab == ResearchSubTab.SURVEYS,
                    label = "Surveys (${state.surveys.size})",
                    icon = Icons.Rounded.Bookmark,
                    onClick = {
                        selectedStatus = null
                        onSubTabChange(ResearchSubTab.SURVEYS)
                    },
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // Search bar
        item {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = {
                    Text(
                        if (state.researchSubTab == ResearchSubTab.TRACKS)
                            "Search papers, codes, benchmarks, notes…"
                        else "Search surveys, Zotero keys, takeaways…",
                        fontSize = 12.5.sp
                    )
                },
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

        // Track filter strip
        if (state.tracks.isNotEmpty()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FilterChipPill(
                        selected = selectedTrackId == null,
                        label = "All Tracks",
                        onClick = { selectedTrackId = null }
                    )
                    state.tracks.forEach { tr ->
                        FilterChipPill(
                            selected = selectedTrackId == tr.id,
                            label = tr.name.ifBlank { tr.id },
                            highlight = tr.isActive,
                            onClick = { selectedTrackId = if (selectedTrackId == tr.id) null else tr.id }
                        )
                    }
                }
            }
        }

        // Status filter strip
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FilterChipPill(
                    selected = selectedStatus == null,
                    label = "All Status",
                    onClick = { selectedStatus = null }
                )
                statuses.forEach { st ->
                    FilterChipPill(
                        selected = selectedStatus == st,
                        label = st,
                        onClick = { selectedStatus = if (selectedStatus == st) null else st }
                    )
                }
            }
        }

        if (state.researchSubTab == ResearchSubTab.TRACKS) {
            // Compact Track overview cards when unfiltered
            if (selectedTrackId == null && query.isBlank() && selectedStatus == null && state.tracks.isNotEmpty()) {
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        state.tracks.forEach { tr ->
                            val paperCount = state.papers.count { it.trackId == tr.id }
                            TrackMiniCard(
                                track = tr,
                                paperCount = paperCount,
                                onClick = { selectedTrackId = tr.id }
                            )
                        }
                    }
                }
            }

            if (filteredPapers.isEmpty()) {
                item {
                    EmptySectionCard(
                        title = if (state.syncing) "Syncing Supabase…" else "No matching papers",
                        subtitle = "Pull down or tap the Sync icon to fetch live records from Project McLM."
                    )
                }
            } else {
                items(filteredPapers, key = { it.id }) { paper ->
                    PaperCard(
                        paper = paper,
                        trackName = trackMap[paper.trackId]?.name ?: "Unassigned",
                        onClick = { onOpenPaper(paper) }
                    )
                }
            }
        } else {
            if (filteredSurveys.isEmpty()) {
                item {
                    EmptySectionCard(
                        title = if (state.syncing) "Syncing Supabase…" else "No matching surveys",
                        subtitle = "Surveys synced from your web portal appear here for reading & reference."
                    )
                }
            } else {
                items(filteredSurveys, key = { it.id }) { sv ->
                    SurveyCard(
                        survey = sv,
                        trackName = trackMap[sv.trackId]?.name ?: "Unassigned",
                        onOpenUrl = onOpenUrl
                    )
                }
            }
        }
    }
}

@Composable
private fun SubTabPill(
    selected: Boolean,
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(11.dp))
            .background(if (selected) p.accent else Color.Transparent)
            .clickable { onClick() }
            .padding(vertical = 9.dp, horizontal = 8.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            icon,
            null,
            tint = if (selected) p.onAccent else p.textSecondary,
            modifier = Modifier.size(14.dp)
        )
        Spacer(Modifier.width(5.dp))
        Text(
            label,
            fontSize = 11.5.sp,
            fontWeight = FontWeight.Bold,
            color = if (selected) p.onAccent else p.textSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun FilterChipPill(
    selected: Boolean,
    label: String,
    highlight: Boolean = false,
    onClick: () -> Unit
) {
    val p = MclmColors.current
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) p.accentSoft else p.elevated)
            .border(
                1.dp,
                when {
                    selected -> p.accent
                    highlight -> p.success.copy(alpha = 0.45f)
                    else -> p.border
                },
                RoundedCornerShape(999.dp)
            )
            .clickable { onClick() }
            .padding(horizontal = 11.dp, vertical = 6.dp)
    ) {
        Text(
            label,
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = when {
                selected -> p.accent
                highlight -> p.success
                else -> p.textSecondary
            },
            maxLines = 1
        )
    }
}

@Composable
private fun TrackMiniCard(
    track: NativeTrack,
    paperCount: Int,
    onClick: () -> Unit
) {
    val p = MclmColors.current
    LiquidGlassSurface(
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .width(195.dp)
            .clickable { onClick() }
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Rounded.FolderOpen, null, tint = p.accent, modifier = Modifier.size(16.dp))
                Text(
                    "$paperCount papers",
                    style = MaterialTheme.typography.labelSmall,
                    color = if (track.isActive) p.success else p.textTertiary
                )
            }
            Text(
                track.name.ifBlank { "Track" },
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                color = p.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (track.description.isNotBlank()) {
                Text(
                    track.description,
                    fontSize = 11.sp,
                    color = p.textSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 14.5.sp
                )
            }
        }
    }
}

@Composable
private fun PaperCard(
    paper: NativePaper,
    trackName: String,
    onClick: () -> Unit
) {
    val p = MclmColors.current
    val runCount = remember(paper.benchmarkJson) { paper.parsedBenchmark().runs.size }
    val statusColor = when (paper.status) {
        "Submitted" -> p.success
        "Writing" -> p.warning
        "Resurrecting Baseline", "Modifying" -> p.accent
        else -> p.textSecondary
    }

    LiquidGlassSurface(
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (paper.code.isNotBlank()) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(p.accentSoft)
                                .padding(horizontal = 7.dp, vertical = 2.dp)
                        ) {
                            Text(
                                paper.code,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = p.accent
                            )
                        }
                    }
                    Text(
                        trackName,
                        fontSize = 10.5.sp,
                        color = p.textTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(statusColor.copy(alpha = 0.14f))
                        .border(1.dp, statusColor.copy(alpha = 0.35f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Text(
                        paper.status,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = statusColor
                    )
                }
            }

            Text(
                paper.title.ifBlank { "(Untitled Paper)" },
                style = MaterialTheme.typography.titleMedium,
                color = p.textPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    listOf(paper.targetVenue, paper.benchmarkName)
                        .filter { it.isNotBlank() }
                        .joinToString(" · ")
                        .ifBlank { "Tap to read notes & links" },
                    fontSize = 11.5.sp,
                    color = p.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (runCount > 0) {
                    Spacer(Modifier.width(8.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(Icons.Rounded.AutoGraph, null, tint = p.success, modifier = Modifier.size(13.dp))
                        Text(
                            "$runCount runs",
                            style = MaterialTheme.typography.labelSmall,
                            color = p.success
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SurveyCard(
    survey: NativeSurvey,
    trackName: String,
    onOpenUrl: (String) -> Unit
) {
    val p = MclmColors.current
    val statusColor = when (survey.status) {
        "Summarized" -> p.success
        "Reading" -> p.accent
        else -> p.textSecondary
    }

    LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    listOf(trackName, survey.zoteroKey).filter { it.isNotBlank() }.joinToString(" · "),
                    fontFamily = FontFamily.Monospace,
                    fontSize = 10.sp,
                    color = p.textTertiary
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(statusColor.copy(alpha = 0.14f))
                        .border(1.dp, statusColor.copy(alpha = 0.35f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Text(
                        survey.status,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = statusColor
                    )
                }
            }
            Text(
                survey.title.ifBlank { "(Untitled Survey)" },
                style = MaterialTheme.typography.titleMedium,
                color = p.textPrimary
            )
            if (survey.takeaways.isNotBlank()) {
                Text(
                    survey.takeaways,
                    fontSize = 12.sp,
                    lineHeight = 17.sp,
                    color = p.textSecondary,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (survey.url.isNotBlank()) {
                Row(
                    modifier = Modifier
                        .padding(top = 4.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(p.base)
                        .border(1.dp, p.border, RoundedCornerShape(10.dp))
                        .clickable { onOpenUrl(survey.url) }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(Icons.Rounded.OpenInNew, null, tint = p.accent, modifier = Modifier.size(13.dp))
                    Text("Open Survey", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = p.accent)
                }
            }
        }
    }
}

@Composable
fun EmptySectionCard(title: String, subtitle: String) {
    val p = MclmColors.current
    LiquidGlassSurface(shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            McLMLogo(width = 48.dp)
            Spacer(Modifier.height(2.dp))
            Text(title, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = p.textPrimary)
            Text(subtitle, fontSize = 12.sp, color = p.textSecondary)
        }
    }
}
