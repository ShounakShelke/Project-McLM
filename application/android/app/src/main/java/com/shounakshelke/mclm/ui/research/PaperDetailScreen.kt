package com.shounakshelke.mclm.ui.research

import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.bridge.BenchmarkRunItem
import com.shounakshelke.mclm.bridge.NativePaper
import com.shounakshelke.mclm.bridge.NativeTrack
import com.shounakshelke.mclm.ui.components.GridBackdrop
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.MarkdownNotesBlock
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.theme.MclmColors

@Composable
fun PaperDetailScreen(
    paper: NativePaper,
    tracks: List<NativeTrack>,
    ttsSpeaking: Boolean,
    onBack: () -> Unit,
    onOpenUrl: (String) -> Unit,
    onSpeak: (String) -> Unit,
    onShare: (String, String) -> Unit
) {
    val p = MclmColors.current
    val trackName = tracks.firstOrNull { it.id == paper.trackId }?.name ?: "Unassigned Track"
    val suite = remember(paper.benchmarkJson) { paper.parsedBenchmark() }
    val customLinks = remember(paper.linksJson) { paper.parsedLinks() }

    val quickLinks = buildList {
        if (paper.paperUrl.isNotBlank()) add("Paper / arXiv" to paper.paperUrl)
        if (paper.benchmarkUrl.isNotBlank()) add("Benchmark" to paper.benchmarkUrl)
        if (paper.repoUrl.isNotBlank()) add("Repository" to paper.repoUrl)
        if (paper.colabUrl.isNotBlank()) add("Colab" to paper.colabUrl)
        if (paper.driveUrl.isNotBlank()) add("Drive" to paper.driveUrl)
        if (paper.githubUrl.isNotBlank()) add("GitHub" to paper.githubUrl)
        if (paper.overleafUrl.isNotBlank()) add("Overleaf" to paper.overleafUrl)
        customLinks.forEach { add(it.label to it.url) }
    }

    val readAloudText = remember(paper) {
        buildString {
            append(paper.title)
            if (paper.targetVenue.isNotBlank()) append(". Target venue: ${paper.targetVenue}.")
            if (paper.datasetNotes.isNotBlank()) append(" Dataset notes: ${paper.datasetNotes}.")
            if (paper.methodologyNotes.isNotBlank()) append(" Methodology notes: ${paper.methodologyNotes}.")
        }
    }

    GridBackdrop {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            // Top bar with McLMLogo + TTS + Share
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(p.popoverBg)
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back", tint = p.textPrimary)
                }
                McLMLogo(width = 30.dp)
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        paper.code.ifBlank { "Paper Detail" },
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = p.accent
                    )
                    Text(
                        "Read & Explain · View-Only",
                        fontSize = 10.sp,
                        color = p.textTertiary
                    )
                }
                IconButton(onClick = { onSpeak(readAloudText) }) {
                    Icon(
                        if (ttsSpeaking) Icons.Rounded.Stop else Icons.AutoMirrored.Rounded.VolumeUp,
                        "Read Aloud",
                        tint = if (ttsSpeaking) p.danger else p.accent
                    )
                }
                IconButton(onClick = {
                    onShare(paper.title, "${paper.title}\n\n${paper.toBibtex()}")
                }) {
                    Icon(Icons.Rounded.Share, "Share BibTeX", tint = p.textSecondary)
                }
            }
            HorizontalDivider(color = p.border)

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Header card
                item {
                    LiquidGlassSurface(shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(p.accentSoft)
                                        .padding(horizontal = 9.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        paper.status,
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = p.accent
                                    )
                                }
                                Text(
                                    trackName,
                                    fontSize = 11.sp,
                                    color = p.textTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Text(
                                paper.title.ifBlank { "(Untitled Paper)" },
                                style = MaterialTheme.typography.titleLarge,
                                color = p.textPrimary
                            )
                            if (paper.targetVenue.isNotBlank() || paper.benchmarkName.isNotBlank()) {
                                Text(
                                    listOf(
                                        paper.targetVenue.takeIf { it.isNotBlank() }?.let { "Venue: $it" },
                                        paper.benchmarkName.takeIf { it.isNotBlank() }?.let { "Benchmark: $it" }
                                    ).filterNotNull().joinToString(" · "),
                                    fontSize = 12.sp,
                                    color = p.textSecondary
                                )
                            }
                        }
                    }
                }

                // Quick links
                if (quickLinks.isNotEmpty()) {
                    item {
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.Link, null, tint = p.accent, modifier = Modifier.size(16.dp))
                                    Text("Quick Links", fontWeight = FontWeight.Bold, fontSize = 13.5.sp, color = p.textPrimary)
                                }
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    quickLinks.forEach { (label, url) ->
                                        Row(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(11.dp))
                                                .background(p.base)
                                                .border(1.dp, p.border, RoundedCornerShape(11.dp))
                                                .clickable { onOpenUrl(url) }
                                                .padding(horizontal = 11.dp, vertical = 8.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                                        ) {
                                            Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = p.textPrimary)
                                            Icon(Icons.Rounded.OpenInNew, null, tint = p.accent, modifier = Modifier.size(13.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Dataset & Auditing Notes
                if (paper.datasetNotes.isNotBlank()) {
                    item {
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.FolderOpen, null, tint = p.warning, modifier = Modifier.size(16.dp))
                                    Text("Dataset & Auditing Notes", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = p.textPrimary)
                                }
                                MarkdownNotesBlock(paper.datasetNotes)
                            }
                        }
                    }
                }

                // Methodology & Idea Notes
                if (paper.methodologyNotes.isNotBlank()) {
                    item {
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.Description, null, tint = p.accent, modifier = Modifier.size(16.dp))
                                    Text("Methodology & Explanation", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = p.textPrimary)
                                }
                                MarkdownNotesBlock(paper.methodologyNotes)
                            }
                        }
                    }
                }

                // Benchmark Dashboard (native Compose bar chart + run table!)
                if (suite.runs.isNotEmpty() || suite.model.isNotBlank() || suite.dataset.isNotBlank()) {
                    item {
                        LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.AutoGraph, null, tint = p.success, modifier = Modifier.size(16.dp))
                                    Text("Benchmark Dashboard", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = p.textPrimary)
                                }
                                val metaLine = listOf(
                                    suite.dataset.takeIf { it.isNotBlank() }?.let { "Dataset: $it" },
                                    suite.model.takeIf { it.isNotBlank() }?.let { "Model: $it" },
                                    suite.verifier.takeIf { it.isNotBlank() }?.let { "Verifier: $it" },
                                    suite.hardware.takeIf { it.isNotBlank() }?.let { "HW: $it" }
                                ).filterNotNull().joinToString(" · ")
                                if (metaLine.isNotBlank()) {
                                    Text(metaLine, fontSize = 11.5.sp, color = p.textSecondary)
                                }
                                if (suite.runs.isNotEmpty()) {
                                    BenchmarkBarChart(runs = suite.runs)
                                    HorizontalDivider(color = p.border)
                                    suite.runs.forEach { run ->
                                        RunMetricRow(run)
                                    }
                                }
                            }
                        }
                    }
                }

                // BibTeX card
                item {
                    LiquidGlassSurface(shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.Code, null, tint = p.textSecondary, modifier = Modifier.size(15.dp))
                                    Text("BibTeX Citation", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = p.textPrimary)
                                }
                                Text(
                                    "Share",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = p.accent,
                                    modifier = Modifier.clickable { onShare("BibTeX", paper.toBibtex()) }
                                )
                            }
                            Text(
                                paper.toBibtex(),
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.5.sp,
                                lineHeight = 15.sp,
                                color = p.textSecondary,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(p.base)
                                    .padding(10.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BenchmarkBarChart(runs: List<BenchmarkRunItem>) {
    val p = MclmColors.current
    val hasAuroc = runs.any { it.aurocMean != null }
    val hasF1 = runs.any { it.f1Mean != null }
    if (!hasAuroc && !hasF1) return

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (hasAuroc) LegendChip("AUROC", p.accent)
            if (hasF1) LegendChip("F1", p.success)
        }
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(140.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(p.base)
                .padding(12.dp)
        ) {
            val count = runs.size.coerceAtLeast(1)
            val groupW = size.width / count
            val barW = (groupW * 0.30f).coerceAtMost(32.dp.toPx())
            val maxVal = 1.0f
            for (i in 0..4) {
                val y = size.height * (i / 4f)
                drawLine(p.border, Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
            }
            runs.forEachIndexed { idx, run ->
                val centerX = groupW * idx + groupW / 2f
                run.aurocMean?.toFloat()?.coerceIn(0f, maxVal)?.let { v ->
                    val h = (v / maxVal) * size.height
                    drawRoundRect(
                        color = p.accent,
                        topLeft = Offset(centerX - barW - 2f, size.height - h),
                        size = Size(barW, h),
                        cornerRadius = CornerRadius(4f, 4f)
                    )
                }
                run.f1Mean?.toFloat()?.coerceIn(0f, maxVal)?.let { v ->
                    val h = (v / maxVal) * size.height
                    drawRoundRect(
                        color = p.success,
                        topLeft = Offset(centerX + 2f, size.height - h),
                        size = Size(barW, h),
                        cornerRadius = CornerRadius(4f, 4f)
                    )
                }
            }
        }
    }
}

@Composable
private fun LegendChip(label: String, color: androidx.compose.ui.graphics.Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(Modifier.size(8.dp).clip(RoundedCornerShape(2.dp)).background(color))
        Text(label, fontFamily = FontFamily.Monospace, fontSize = 10.sp, color = MclmColors.current.textSecondary)
    }
}

@Composable
private fun RunMetricRow(run: BenchmarkRunItem) {
    val p = MclmColors.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(p.base)
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Text(run.name, fontWeight = FontWeight.Bold, fontSize = 12.5.sp, color = p.textPrimary)
        val metrics = buildList {
            run.aurocMean?.let { add("AUROC ${String.format("%.4f", it)}") }
            run.f1Mean?.let { add("F1 ${String.format("%.4f", it)}") }
            run.precision?.let { add("P ${String.format("%.3f", it)}") }
            run.recall?.let { add("R ${String.format("%.3f", it)}") }
            run.latencyMs?.let { add("${String.format("%.1f", it)}ms") }
            run.pValue?.let { add("p=${String.format("%.4f", it)}") }
        }.joinToString(" · ")
        if (metrics.isNotBlank()) {
            Text(metrics, fontFamily = FontFamily.Monospace, fontSize = 10.5.sp, color = p.accent)
        }
        if (run.notes.isNotBlank()) {
            Text(run.notes, fontSize = 11.sp, color = p.textSecondary)
        }
    }
}
