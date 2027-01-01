package com.shounakshelke.mclm.ui.reader

import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.bridge.MclmNativeBridge
import com.shounakshelke.mclm.bridge.NativeFolder
import com.shounakshelke.mclm.bridge.NativeLibraryDoc
import com.shounakshelke.mclm.bridge.NativeReadBlock
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.components.formatBytesHuman
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

private data class ReaderThemeSpec(
    val id: String,
    val label: String,
    val swatch: Color,
    val backdrop: Color,
    val paperBg: Color,
    val text: Color,
    val muted: Color,
    val glassBg: Color,
    val glassBorder: Color,
    val pdfFilter: ColorFilter?
)

private val READER_THEMES = listOf(
    ReaderThemeSpec(
        id = "day", label = "Day",
        swatch = Color(0xFFFFFFFF), backdrop = Color(0xFFEAECEF), paperBg = Color(0xFFFFFFFF),
        text = Color(0xFF111827), muted = Color(0xFF4B5563),
        glassBg = Color(0xE0FFFFFF), glassBorder = Color(0x1F0F172A),
        pdfFilter = null
    ),
    ReaderThemeSpec(
        id = "sepia", label = "Sepia",
        swatch = Color(0xFFF5ECD7), backdrop = Color(0xFFE7DAC0), paperBg = Color(0xFFF6EEDF),
        text = Color(0xFF3A2E21), muted = Color(0xFF6E5B45),
        glassBg = Color(0xE0F6EEDF), glassBorder = Color(0x283A2E21),
        pdfFilter = ColorFilter.colorMatrix(
            ColorMatrix(
                floatArrayOf(
                    0.96f, 0.05f, 0.0f, 0f, 0f,
                    0.02f, 0.90f, 0.0f, 0f, 0f,
                    0.0f, 0.02f, 0.78f, 0f, 0f,
                    0f, 0f, 0f, 1f, 0f
                )
            )
        )
    ),
    ReaderThemeSpec(
        id = "night", label = "Night",
        swatch = Color(0xFF12141A), backdrop = Color(0xFF0B0D13), paperBg = Color(0xFF141720),
        text = Color(0xFFE6E9F2), muted = Color(0xFF9AA3B5),
        glassBg = Color(0xE012151F), glassBorder = Color(0x24FFFFFF),
        pdfFilter = ColorFilter.colorMatrix(
            ColorMatrix(
                floatArrayOf(
                    -0.88f, 0f, 0f, 0f, 232f,
                    0f, -0.88f, 0f, 0f, 235f,
                    0f, 0f, -0.85f, 0f, 240f,
                    0f, 0f, 0f, 1f, 0f
                )
            )
        )
    ),
    ReaderThemeSpec(
        id = "oled", label = "OLED",
        swatch = Color(0xFF050506), backdrop = Color(0xFF000000), paperBg = Color(0xFF09090B),
        text = Color(0xFFEBE6DC), muted = Color(0xFF9E978B),
        glassBg = Color(0xE60C0C0E), glassBorder = Color(0x28EBE6DC),
        pdfFilter = ColorFilter.colorMatrix(
            ColorMatrix(
                floatArrayOf(
                    -0.96f, 0f, 0f, 0f, 240f,
                    0f, -0.96f, 0f, 0f, 238f,
                    0f, 0f, -0.96f, 0f, 234f,
                    0f, 0f, 0f, 1f, 0f
                )
            )
        )
    ),
    ReaderThemeSpec(
        id = "amber", label = "Amber",
        swatch = Color(0xFF1C140D), backdrop = Color(0xFF120C07), paperBg = Color(0xFF1A130C),
        text = Color(0xFFF2D8B3), muted = Color(0xFFBA9B72),
        glassBg = Color(0xE61A130C), glassBorder = Color(0x28F2D8B3),
        pdfFilter = ColorFilter.colorMatrix(
            ColorMatrix(
                floatArrayOf(
                    -0.92f, 0f, 0f, 0f, 245f,
                    0f, -0.82f, 0f, 0f, 212f,
                    0f, 0f, -0.68f, 0f, 165f,
                    0f, 0f, 0f, 1f, 0f
                )
            )
        )
    )
)

/**
 * Built-in Native PDF / DOCX / DOCM / MD Reader:
 * - Real PDF rendering via Android's built-in C++ PDFium `PdfRenderer` + Rust local file cache
 * - Real DOCX/DOCM/HTML/MD parsing via Rust `mclm-doc` (OOXML ZIP/XML safe reader)
 * - 5 saved reading themes (Day, Sepia, Night, OLED, Amber) matching MobileLibraryReader.tsx
 * - Pinch-to-zoom, double-tap zoom, search, Outline/TOC, Auto-Scroll, TTS Read-Aloud, Share/Open
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReaderScreen(
    doc: NativeLibraryDoc,
    folders: List<NativeFolder>,
    readerThemeId: String,
    ttsSpeaking: Boolean,
    onSelectReaderTheme: (String) -> Unit,
    onBack: () -> Unit,
    onSpeak: (String) -> Unit,
    onShareFile: (String) -> Unit,
    onOpenUrl: (String) -> Unit
) {
    val isPdf = doc.fileType.equals("pdf", ignoreCase = true)
    val theme = remember(readerThemeId) {
        READER_THEMES.firstOrNull { it.id == readerThemeId } ?: READER_THEMES[2]
    }
    val folderName = remember(doc.folderId, folders) {
        folders.firstOrNull { it.id == doc.folderId }?.name ?: "Root"
    }

    var barsVisible by remember { mutableStateOf(true) }
    var themeSheetOpen by remember { mutableStateOf(false) }
    var infoSheetOpen by remember { mutableStateOf(false) }
    var searchOpen by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var autoScrollSpeed by remember { mutableIntStateOf(0) } // 0..3
    var textScale by remember { mutableFloatStateOf(1f) }
    var pdfZoom by remember { mutableFloatStateOf(1f) }
    var loading by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    // PDF native renderer state
    var cachedPdfPath by remember(doc.id) { mutableStateOf<String?>(doc.localPath) }
    var pdfRenderer by remember(doc.id) { mutableStateOf<PdfRenderer?>(null) }
    var pdfDescriptor by remember(doc.id) { mutableStateOf<ParcelFileDescriptor?>(null) }
    val pdfMutex = remember(doc.id) { Mutex() }
    var pageCount by remember(doc.id) { mutableIntStateOf(1) }
    var currentPage by remember(doc.id) { mutableIntStateOf(0) }

    // DOCX / MD Rust-parsed blocks
    var docBlocks by remember(doc.id) { mutableStateOf<List<NativeReadBlock>>(emptyList()) }

    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    // Close native PDF handles safely
    DisposableEffect(doc.id) {
        onDispose {
            runCatching { pdfRenderer?.close() }
            runCatching { pdfDescriptor?.close() }
        }
    }

    // Load PDF or DOCX/MD via Rust backend
    LaunchedEffect(doc.id) {
        loading = true
        errorMsg = null
        try {
            if (isPdf) {
                val localPath = MclmNativeBridge.ensureLibraryFileCached(doc.id)
                cachedPdfPath = localPath
                val (fd, renderer) = withContext(Dispatchers.IO) {
                    val file = File(localPath)
                    val pfd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
                    pfd to PdfRenderer(pfd)
                }
                pdfDescriptor = fd
                pdfRenderer = renderer
                pageCount = renderer.pageCount.coerceAtLeast(1)
            } else {
                docBlocks = MclmNativeBridge.parseDocBlocks(doc.id)
            }
        } catch (e: Exception) {
            errorMsg = e.message ?: "Unable to open this file inline."
        } finally {
            loading = false
        }
    }

    // Track visible PDF page cleanly outside composition
    LaunchedEffect(listState, isPdf) {
        if (!isPdf) return@LaunchedEffect
        snapshotFlow { listState.firstVisibleItemIndex }.collect { idx ->
            currentPage = idx
        }
    }

    // Auto-scroll loop
    LaunchedEffect(autoScrollSpeed, isPdf, pageCount) {
        if (autoScrollSpeed == 0) return@LaunchedEffect
        val stepPx = when (autoScrollSpeed) {
            1 -> 2.5f
            2 -> 5.5f
            else -> 10f
        }
        while (autoScrollSpeed > 0) {
            delay(16L)
            listState.dispatchRawDelta(stepPx)
        }
    }

    val headings = remember(docBlocks) {
        docBlocks.mapIndexedNotNull { idx, b -> if (b.kind == "heading") idx to b.text else null }
    }

    val matchingBlockIndices = remember(docBlocks, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) emptyList()
        else docBlocks.mapIndexedNotNull { idx, b ->
            if (b.text.lowercase().contains(q)) idx else null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(theme.backdrop)
            .pointerInput(isPdf) {
                if (isPdf) {
                    detectTransformGestures { _, _, zoom, _ ->
                        pdfZoom = (pdfZoom * zoom).coerceIn(1f, 3f)
                    }
                }
            }
            .pointerInput(isPdf) {
                detectTapGestures(
                    onTap = { barsVisible = !barsVisible },
                    onDoubleTap = {
                        if (isPdf) pdfZoom = if (pdfZoom > 1.2f) 1f else 1.75f
                    }
                )
            }
    ) {
        when {
            loading -> {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    McLMLogo(width = 56.dp)
                    CircularProgressIndicator(color = theme.text)
                    Text(
                        if (isPdf) "Caching & opening PDF…" else "Parsing document in Rust…",
                        color = theme.muted,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.5.sp
                    )
                }
            }
            errorMsg != null -> {
                Column(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .padding(28.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    McLMLogo(width = 52.dp)
                    Text("Unable to render inline", fontWeight = FontWeight.Bold, fontSize = 17.sp, color = theme.text)
                    Text(errorMsg ?: "", fontSize = 12.sp, color = theme.muted)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(onClick = onBack) { Text("Back", color = theme.text) }
                        if (!doc.publicUrl.isNullOrBlank()) {
                            Button(onClick = { onOpenUrl(doc.publicUrl) }) {
                                Icon(Icons.Rounded.OpenInNew, null, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Open Original")
                            }
                        }
                    }
                }
            }
            isPdf && pdfRenderer != null -> {
                val renderer = pdfRenderer!!
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer {
                            scaleX = pdfZoom
                            scaleY = pdfZoom
                        },
                    contentPadding = PaddingValues(top = 78.dp, bottom = 108.dp, start = 10.dp, end = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(pageCount, key = { it }) { pageIdx ->
                        PdfPageCard(
                            renderer = renderer,
                            mutex = pdfMutex,
                            pageIndex = pageIdx,
                            colorFilter = theme.pdfFilter,
                            paperBg = theme.paperBg,
                            textMuted = theme.muted
                        )
                    }
                }
            }
            else -> {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .background(theme.paperBg),
                    contentPadding = PaddingValues(top = 82.dp, bottom = 116.dp, start = 20.dp, end = 20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    itemsIndexed(docBlocks) { idx, block ->
                        val isMatch = matchingBlockIndices.contains(idx)
                        DocReadBlockView(
                            block = block,
                            scale = textScale,
                            theme = theme,
                            highlighted = isMatch
                        )
                    }
                }
            }
        }

        // Top Liquid Glass Bar with McLMLogo
        AnimatedVisibility(
            visible = barsVisible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(horizontal = 10.dp, vertical = 8.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(theme.glassBg)
                        .border(1.dp, theme.glassBorder, RoundedCornerShape(18.dp))
                        .padding(horizontal = 4.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Back", tint = theme.text)
                    }
                    McLMLogo(width = 28.dp)
                    Spacer(Modifier.width(7.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            doc.title.ifBlank { doc.filename },
                            color = theme.text,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.5.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            if (isPdf) "PDF · Page ${currentPage + 1}/$pageCount"
                            else "${doc.filename.substringAfterLast('.', doc.fileType).uppercase()} · View-Only",
                            color = theme.muted,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 9.5.sp
                        )
                    }
                    if (!isPdf) {
                        IconButton(onClick = { searchOpen = !searchOpen }) {
                            Icon(Icons.Rounded.Search, "Search", tint = theme.text, modifier = Modifier.size(20.dp))
                        }
                    }
                    IconButton(onClick = {
                        val speech = if (isPdf) {
                            "Viewing PDF ${doc.title}. Use Read mode or download to share."
                        } else {
                            docBlocks.joinToString(". ") { it.text }.take(3800)
                        }
                        onSpeak(speech)
                    }) {
                        Icon(
                            if (ttsSpeaking) Icons.Rounded.Stop else Icons.AutoMirrored.Rounded.VolumeUp,
                            "Read Aloud",
                            tint = if (ttsSpeaking) Color(0xFFFB7185) else theme.text,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    IconButton(onClick = { themeSheetOpen = true }) {
                        Icon(Icons.Rounded.Palette, "Reader Theme", tint = theme.text, modifier = Modifier.size(20.dp))
                    }
                    IconButton(onClick = { infoSheetOpen = true }) {
                        Icon(Icons.Rounded.Info, "Document Info", tint = theme.text, modifier = Modifier.size(20.dp))
                    }
                }

                // Inline Search Bar for DOCX / MD
                if (searchOpen && !isPdf) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(theme.glassBg)
                            .border(1.dp, theme.glassBorder, RoundedCornerShape(14.dp))
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            placeholder = { Text("Find in document…", fontSize = 12.sp) },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        if (matchingBlockIndices.isNotEmpty()) {
                            Text(
                                "${matchingBlockIndices.size} hits",
                                color = theme.text,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.sp,
                                modifier = Modifier
                                    .clickable {
                                        scope.launch { listState.animateScrollToItem(matchingBlockIndices.first()) }
                                    }
                                    .padding(horizontal = 8.dp)
                            )
                        }
                        IconButton(onClick = { searchOpen = false; searchQuery = "" }) {
                            Icon(Icons.Rounded.Close, "Close", tint = theme.text)
                        }
                    }
                }
            }
        }

        // Bottom Liquid Glass Control / Scrubber Pill
        AnimatedVisibility(
            visible = barsVisible && !loading && errorMsg == null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 12.dp, vertical = 10.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(theme.glassBg)
                    .border(1.dp, theme.glassBorder, RoundedCornerShape(20.dp))
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (isPdf) {
                        Text(
                            "Page ${currentPage + 1} / $pageCount · ${(pdfZoom * 100).toInt()}%",
                            color = theme.text,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.5.sp
                        )
                    } else {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { textScale = (textScale - 0.1f).coerceAtLeast(0.75f) },
                                modifier = Modifier.size(30.dp)
                            ) { Icon(Icons.Rounded.Remove, "Smaller", tint = theme.text, modifier = Modifier.size(16.dp)) }
                            Text(
                                "${(textScale * 100).toInt()}%",
                                color = theme.text,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.5.sp
                            )
                            IconButton(
                                onClick = { textScale = (textScale + 0.1f).coerceAtMost(1.8f) },
                                modifier = Modifier.size(30.dp)
                            ) { Icon(Icons.Rounded.Add, "Larger", tint = theme.text, modifier = Modifier.size(16.dp)) }
                        }
                    }

                    // Auto-scroll speed button (pdfcraft-android feature)
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .border(1.dp, theme.glassBorder, RoundedCornerShape(999.dp))
                            .clickable { autoScrollSpeed = (autoScrollSpeed + 1) % 4 }
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            if (autoScrollSpeed > 0) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                            "Auto-scroll",
                            tint = theme.text,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            when (autoScrollSpeed) {
                                1 -> "Slow"
                                2 -> "Med"
                                3 -> "Fast"
                                else -> "Auto"
                            },
                            color = theme.text,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.sp
                        )
                    }
                }

                if (isPdf && pageCount > 1) {
                    Slider(
                        value = currentPage.toFloat(),
                        onValueChange = { target ->
                            val idx = target.toInt().coerceIn(0, pageCount - 1)
                            currentPage = idx
                            scope.launch { listState.scrollToItem(idx) }
                        },
                        valueRange = 0f..(pageCount - 1).toFloat()
                    )
                }
            }
        }
    }

    // 5-Theme Picker Sheet
    if (themeSheetOpen) {
        ModalBottomSheet(onDismissRequest = { themeSheetOpen = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 10.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Reading Surface Theme", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    READER_THEMES.forEach { spec ->
                        val active = spec.id == readerThemeId
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(5.dp),
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    onSelectReaderTheme(spec.id)
                                    themeSheetOpen = false
                                }
                                .padding(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(spec.swatch)
                                    .border(
                                        if (active) 3.dp else 1.dp,
                                        if (active) Color(0xFF638CFF) else Color.Gray.copy(alpha = 0.4f),
                                        CircleShape
                                    )
                            )
                            Text(spec.label, fontSize = 11.sp, fontWeight = if (active) FontWeight.Bold else FontWeight.Normal)
                        }
                    }
                }
            }
        }
    }

    // Info & Outline Sheet
    if (infoSheetOpen) {
        ModalBottomSheet(onDismissRequest = { infoSheetOpen = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 10.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    McLMLogo(width = 38.dp)
                    Column {
                        Text(doc.title.ifBlank { doc.filename }, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        Text(doc.filename, fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = Color.Gray)
                    }
                }
                HorizontalDivider()
                Text(
                    "Folder: $folderName · Type: ${doc.fileType.uppercase()} · Size: ${formatBytesHuman(doc.fileSizeBytes)}",
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp
                )
                if (headings.isNotEmpty()) {
                    Text("Outline (${headings.size} sections)", fontWeight = FontWeight.Bold, fontSize = 13.5.sp)
                    headings.take(12).forEach { (idx, title) ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .clickable {
                                    infoSheetOpen = false
                                    scope.launch { listState.animateScrollToItem(idx) }
                                }
                                .padding(vertical = 6.dp, horizontal = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(Icons.Rounded.MenuBook, null, modifier = Modifier.size(14.dp))
                            Text(title, fontSize = 12.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    if (!cachedPdfPath.isNullOrBlank()) {
                        Button(
                            onClick = { onShareFile(cachedPdfPath!!) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Rounded.Share, null, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Share File")
                        }
                    }
                    if (!doc.publicUrl.isNullOrBlank()) {
                        OutlinedButton(
                            onClick = { onOpenUrl(doc.publicUrl) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Rounded.OpenInNew, null, modifier = Modifier.size(15.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Open URL")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PdfPageCard(
    renderer: PdfRenderer,
    mutex: Mutex,
    pageIndex: Int,
    colorFilter: ColorFilter?,
    paperBg: Color,
    textMuted: Color
) {
    var bitmap by remember(renderer, pageIndex) { mutableStateOf<ImageBitmap?>(null) }

    LaunchedEffect(renderer, pageIndex) {
        val rendered = withContext(Dispatchers.IO) {
            mutex.withLock {
                runCatching {
                    val page = renderer.openPage(pageIndex)
                    val targetW = 1200
                    val scale = targetW.toFloat() / page.width.coerceAtLeast(1)
                    val targetH = (page.height * scale).toInt().coerceIn(200, 2400)
                    val bmp = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
                    bmp.eraseColor(AndroidColor.WHITE)
                    page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    page.close()
                    bmp.asImageBitmap()
                }.getOrNull()
            }
        }
        bitmap = rendered
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(paperBg),
        contentAlignment = Alignment.Center
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap!!,
                contentDescription = "Page ${pageIndex + 1}",
                contentScale = ContentScale.FillWidth,
                colorFilter = colorFilter,
                modifier = Modifier.fillMaxWidth()
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(420.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Rendering page ${pageIndex + 1}…", color = textMuted, fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun DocReadBlockView(
    block: NativeReadBlock,
    scale: Float,
    theme: ReaderThemeSpec,
    highlighted: Boolean
) {
    val bg = if (highlighted) Color(0x33FBBF24) else Color.Transparent
    when (block.kind) {
        "heading" -> {
            val sp = when (block.level) {
                1 -> 22f
                2 -> 18.5f
                else -> 16f
            } * scale
            Text(
                text = block.text,
                color = theme.text,
                fontSize = sp.sp,
                fontWeight = FontWeight.Bold,
                lineHeight = (sp * 1.28f).sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(6.dp))
                    .background(bg)
                    .padding(top = 8.dp, bottom = 2.dp)
            )
        }
        "bullet", "numbered" -> Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(6.dp))
                .background(bg),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(if (block.kind == "bullet") "•" else "–", color = theme.muted, fontSize = (15f * scale).sp, fontWeight = FontWeight.Bold)
            Text(
                block.text,
                color = theme.text,
                fontSize = (15f * scale).sp,
                lineHeight = (23f * scale).sp,
                fontFamily = FontFamily.Serif
            )
        }
        "quote" -> Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(theme.backdrop)
                .border(1.dp, theme.glassBorder, RoundedCornerShape(8.dp))
                .padding(12.dp)
        ) {
            Text(
                block.text,
                color = theme.muted,
                fontSize = (14.5f * scale).sp,
                lineHeight = (22f * scale).sp,
                fontStyle = FontStyle.Italic,
                fontFamily = FontFamily.Serif
            )
        }
        "code" -> Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(theme.backdrop)
                .border(1.dp, theme.glassBorder, RoundedCornerShape(10.dp))
                .padding(12.dp)
        ) {
            Text(
                block.text,
                color = theme.text,
                fontFamily = FontFamily.Monospace,
                fontSize = (12f * scale).sp,
                lineHeight = (18f * scale).sp
            )
        }
        "divider" -> HorizontalDivider(color = theme.glassBorder, modifier = Modifier.padding(vertical = 8.dp))
        else -> Text(
            text = block.text,
            color = theme.text,
            fontSize = (15.5f * scale).sp,
            lineHeight = (24.5f * scale).sp,
            fontFamily = FontFamily.Serif,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(6.dp))
                .background(bg)
        )
    }
}
