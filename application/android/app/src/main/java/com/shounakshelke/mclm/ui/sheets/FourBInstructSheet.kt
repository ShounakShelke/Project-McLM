package com.shounakshelke.mclm.ui.sheets

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.FolderKanban
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.components.LiveStatusDot
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.components.SquashToggle
import com.shounakshelke.mclm.ui.components.formatBytesHuman
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.MclmUiState
import com.shounakshelke.mclm.viewmodel.ThemeMode

/**
 * Exact mobile mirror of `web/src/components/BackupDrawer.tsx` (`4B-Instruct`):
 * Control, Workspace KPI Stats, 3-Theme Switch, Offline Cache Vault, Backup Export & 2-Profile Account.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FourBInstructSheet(
    state: MclmUiState,
    onDismiss: () -> Unit,
    onOpenCommand: () -> Unit,
    onThemeChange: (ThemeMode) -> Unit,
    onDynamicColorChange: (Boolean) -> Unit,
    onSync: () -> Unit,
    onShareBackup: () -> Unit,
    onClearCache: () -> Unit,
    onOpenUrl: (String) -> Unit,
    onSignOut: () -> Unit
) {
    val p = MclmColors.current

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = p.popoverBg
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Header with McLMLogo
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    McLMLogo(width = 40.dp)
                    Column {
                        Text("4B-Instruct", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = p.textPrimary)
                        Text("Project McLM v3.2 · Control & Sync Vault", fontFamily = FontFamily.Monospace, fontSize = 10.sp, color = p.textSecondary)
                    }
                }
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(p.success.copy(alpha = 0.14f))
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    LiveStatusDot(color = if (state.offlineMode) p.warning else p.success, size = 6.dp)
                    Text(
                        if (state.offlineMode) "Offline" else "Live",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (state.offlineMode) p.warning else p.success
                    )
                }
            }

            // Command search shortcut
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(p.base)
                    .border(1.dp, p.border, RoundedCornerShape(14.dp))
                    .clickable { onDismiss(); onOpenCommand() }
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Rounded.Search, null, tint = p.accent, modifier = Modifier.size(18.dp))
                Text("Command Search — Papers, Surveys & Docs…", fontSize = 12.sp, color = p.textSecondary)
            }

            // Workspace Stats & Snapshot (exact 2x2 KPIs from BackupDrawer.tsx!)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(p.elevated)
                    .border(1.dp, p.border, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("WORKSPACE STATS & SNAPSHOT", fontFamily = FontFamily.Monospace, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = p.textSecondary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    KpiMini("Active Tracks", "${state.tracks.size}", "${state.activeTracksCount} highlighted", Icons.Rounded.FolderKanban, p.accent, Modifier.weight(1f))
                    KpiMini("Tracked Papers", "${state.papers.size}", "${state.submittedPapersCount} submitted", Icons.Rounded.Science, p.success, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    KpiMini("Surveys", "${state.surveys.size}", "${state.summarizedSurveysCount} summarized", Icons.Rounded.Bookmark, p.warning, Modifier.weight(1f))
                    KpiMini("Bench Runs", "${state.totalBenchmarkRuns}", "Across all papers", Icons.Rounded.AutoGraph, p.danger, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    SmallStat("Library", "${state.documents.size}", Modifier.weight(1f))
                    SmallStat("Folders", "${state.folders.size}", Modifier.weight(1f))
                    SmallStat("Cache", formatBytesHuman(state.cacheSizeBytes), Modifier.weight(1f))
                }
                if (!state.lastSyncedAt.isNullOrBlank()) {
                    Text(
                        "Last synced: ${state.lastSyncedAt.replace('T', ' ').take(19)}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp,
                        color = p.textTertiary
                    )
                }
            }

            // 3-Theme Appearance Selector (exact match with web!)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(p.elevated)
                    .border(1.dp, p.border, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("APPEARANCE (3-THEME SYSTEM)", fontFamily = FontFamily.Monospace, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = p.textSecondary)
                ThemeMode.entries.forEach { mode ->
                    val active = state.themeMode == mode
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (active) p.accentSoft else p.base)
                            .border(1.dp, if (active) p.accent else p.border, RoundedCornerShape(12.dp))
                            .clickable { onThemeChange(mode) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(mode.label, fontSize = 13.sp, fontWeight = if (active) FontWeight.Bold else FontWeight.Medium, color = p.textPrimary)
                        if (active) Text("ACTIVE", fontFamily = FontFamily.Monospace, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = p.accent)
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Material You Dynamic Accent", fontSize = 12.5.sp, color = p.textSecondary)
                    SquashToggle(checked = state.dynamicColorEnabled, onCheckedChange = onDynamicColorChange)
                }
            }

            // Sync, Offline Cache & Backup Export
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(p.elevated)
                    .border(1.dp, p.border, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("SYNC & BACKUP VAULT", fontFamily = FontFamily.Monospace, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = p.textSecondary)
                Button(
                    onClick = onSync,
                    colors = ButtonDefaults.buttonColors(containerColor = p.accent, contentColor = p.onAccent),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (state.syncing) "Syncing Supabase…" else "Sync Now with Supabase", fontWeight = FontWeight.Bold)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(onClick = onShareBackup, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Rounded.Share, null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("JSON Backup", fontSize = 11.5.sp)
                    }
                    OutlinedButton(onClick = onClearCache, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Rounded.DeleteSweep, null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("Clear Cache", fontSize = 11.5.sp)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(onClick = { onOpenUrl("https://github.com/ShounakShelke/Project-McLM") }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Rounded.OpenInNew, null, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("GitHub", fontSize = 11.5.sp)
                    }
                    OutlinedButton(onClick = { onOpenUrl("https://shounakshelke.github.io/Project-McLM/") }, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Rounded.OpenInNew, null, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("Web Portal", fontSize = 11.5.sp)
                    }
                }
            }

            // Active Profile & Switch / Sign Out
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(p.elevated)
                    .border(1.dp, p.border, RoundedCornerShape(18.dp))
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(11.dp))
                            .background(if (state.isAdmin) p.accentSoft else p.base),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            if (state.isAdmin) Icons.Rounded.Shield else Icons.Rounded.Person,
                            null,
                            tint = if (state.isAdmin) p.accent else p.textSecondary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            state.user?.displayName ?: "Guest",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                            color = p.textPrimary
                        )
                        Text(
                            if (state.isAdmin) "Admin · Full Sync (Library View-Only)" else "Guest · Read-Only Public Sync",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.sp,
                            color = p.textSecondary
                        )
                    }
                }
                HorizontalDivider(color = p.border)
                OutlinedButton(onClick = onSignOut, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.AutoMirrored.Rounded.Logout, null, tint = p.danger, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Sign Out & Switch Profile", color = p.danger, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun KpiMini(
    label: String,
    value: String,
    sub: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier
) {
    val p = MclmColors.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(p.base)
            .border(1.dp, p.border, RoundedCornerShape(12.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(label, fontFamily = FontFamily.Monospace, fontSize = 9.5.sp, color = p.textTertiary)
            Icon(icon, null, tint = tint, modifier = Modifier.size(14.dp))
        }
        Text(value, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp, color = p.textPrimary)
        Text(sub, fontSize = 10.sp, color = p.textSecondary)
    }
}

@Composable
private fun SmallStat(label: String, value: String, modifier: Modifier = Modifier) {
    val p = MclmColors.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(p.base)
            .padding(8.dp)
    ) {
        Text(label, fontFamily = FontFamily.Monospace, fontSize = 9.5.sp, color = p.textTertiary)
        Text(value, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = p.textPrimary)
    }
}
