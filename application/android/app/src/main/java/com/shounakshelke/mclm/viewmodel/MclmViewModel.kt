package com.shounakshelke.mclm.viewmodel

import android.app.Application
import android.content.Intent
import android.net.Uri
import android.speech.tts.TextToSpeech
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.shounakshelke.mclm.BuildConfig
import com.shounakshelke.mclm.bridge.MclmNativeBridge
import com.shounakshelke.mclm.bridge.NativeFolder
import com.shounakshelke.mclm.bridge.NativeLibraryDoc
import com.shounakshelke.mclm.bridge.NativePaper
import com.shounakshelke.mclm.bridge.NativeSurvey
import com.shounakshelke.mclm.bridge.NativeTrack
import com.shounakshelke.mclm.bridge.NativeUser
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File
import java.util.Locale

enum class AppRoute { SPLASH, AUTH, MAIN, PAPER_DETAIL, READER }
enum class AppTab { RESEARCH, LIBRARY }
enum class ResearchSubTab { TRACKS, SURVEYS }

enum class ThemeMode(val id: String, val label: String) {
    DARK("dark", "Studio Dark"),
    EINK("eink", "Dark E-Ink Paper"),
    LIGHT("light", "General Light");

    fun next(): ThemeMode = when (this) {
        DARK -> EINK
        EINK -> LIGHT
        LIGHT -> DARK
    }
}

data class MclmUiState(
    val route: AppRoute = AppRoute.SPLASH,
    val activeTab: AppTab = AppTab.RESEARCH,
    val researchSubTab: ResearchSubTab = ResearchSubTab.TRACKS,
    val isAuthenticated: Boolean = false,
    val offlineMode: Boolean = false,
    val user: NativeUser? = null,
    val tracks: List<NativeTrack> = emptyList(),
    val papers: List<NativePaper> = emptyList(),
    val surveys: List<NativeSurvey> = emptyList(),
    val folders: List<NativeFolder> = emptyList(),
    val documents: List<NativeLibraryDoc> = emptyList(),
    val activeFolderId: String? = null,
    val activePaper: NativePaper? = null,
    val activeDoc: NativeLibraryDoc? = null,
    val lastSyncedAt: String? = null,
    val cacheSizeBytes: Long = 0L,
    val syncing: Boolean = false,
    val authBusy: Boolean = false,
    val authError: String? = null,
    val themeMode: ThemeMode = ThemeMode.DARK,
    val readerThemeId: String = "night",
    val dynamicColorEnabled: Boolean = false,
    val commandOpen: Boolean = false,
    val settingsOpen: Boolean = false,
    val statusBanner: String? = null,
    val ttsSpeaking: Boolean = false
) {
    val isAdmin: Boolean get() = user?.isAdmin == true
    val totalBenchmarkRuns: Int get() = papers.sumOf { it.parsedBenchmark().runs.size }
    val activeTracksCount: Int get() = tracks.count { it.isActive }
    val submittedPapersCount: Int get() = papers.count { it.status == "Submitted" }
    val summarizedSurveysCount: Int get() = surveys.count { it.status == "Summarized" }
}

class MclmViewModel(app: Application) : AndroidViewModel(app) {
    private val sessionManager = SessionManager(app)
    private val _uiState = MutableStateFlow(
        MclmUiState(
            themeMode = ThemeMode.entries.firstOrNull { it.id == sessionManager.themeMode }
                ?: ThemeMode.DARK,
            readerThemeId = sessionManager.readerThemeId,
            dynamicColorEnabled = sessionManager.dynamicColorEnabled
        )
    )
    val uiState: StateFlow<MclmUiState> = _uiState.asStateFlow()

    private var tts: TextToSpeech? = null
    private var ttsReady = false

    init {
        bootApp()
    }

    private fun bootApp() {
        viewModelScope.launch {
            val startMs = System.currentTimeMillis()
            val ctx = getApplication<Application>()
            val dbPath = File(ctx.filesDir, "mclm_mirror.sqlite").absolutePath
            val filesDir = File(ctx.filesDir, "mclm-files").apply { mkdirs() }.absolutePath

            val status = runCatching {
                MclmNativeBridge.initApp(
                    dbPath = dbPath,
                    filesDir = filesDir,
                    supabaseUrl = BuildConfig.SUPABASE_URL,
                    supabaseKey = BuildConfig.SUPABASE_ANON_KEY,
                    cachedRefreshToken = sessionManager.refreshToken,
                    cachedRole = sessionManager.sessionRole
                )
            }.getOrNull()

            if (status?.refreshedToken != null) {
                sessionManager.refreshToken = status.refreshedToken
            }

            // Respect 1.0–1.5s kinetic splash budget
            val elapsed = System.currentTimeMillis() - startMs
            if (elapsed < 1050L) delay(1050L - elapsed)

            val authed = status?.isAuthenticated == true
            if (authed) {
                val cached = runCatching { MclmNativeBridge.getCachedWorkspace() }.getOrNull()
                val cacheSize = runCatching { MclmNativeBridge.getCacheSizeBytes() }.getOrDefault(0L)
                _uiState.update {
                    it.copy(
                        route = AppRoute.MAIN,
                        isAuthenticated = true,
                        offlineMode = status?.offlineMode == true,
                        user = status?.user,
                        tracks = cached?.tracks.orEmpty(),
                        papers = cached?.papers.orEmpty(),
                        surveys = cached?.surveys.orEmpty(),
                        folders = cached?.folders.orEmpty(),
                        documents = cached?.documents.orEmpty(),
                        lastSyncedAt = cached?.lastSyncedAt,
                        cacheSizeBytes = cacheSize
                    )
                }
                // Live sync in background right after splash!
                syncWorkspace(silent = true)
            } else {
                _uiState.update {
                    it.copy(
                        route = AppRoute.AUTH,
                        isAuthenticated = false,
                        offlineMode = false,
                        user = null
                    )
                }
            }
        }
    }

    fun signInShounak(email: String, password: String) {
        if (email.isBlank() || password.isBlank()) {
            _uiState.update { it.copy(authError = "Enter your Supabase Admin email and password.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            runCatching { MclmNativeBridge.signInAdmin(email.trim(), password) }
                .onSuccess { res ->
                    sessionManager.refreshToken = res.refreshToken
                    sessionManager.sessionRole = "shounak"
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            isAuthenticated = true,
                            offlineMode = false,
                            user = res.user,
                            route = AppRoute.MAIN,
                            activeTab = AppTab.RESEARCH,
                            authError = null
                        )
                    }
                    syncWorkspace(silent = false)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(authBusy = false, authError = err.message ?: "Admin sign-in failed")
                    }
                }
        }
    }

    fun enterGuest() {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            runCatching { MclmNativeBridge.enterGuest() }
                .onSuccess { user ->
                    sessionManager.refreshToken = null
                    sessionManager.sessionRole = "guest"
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            isAuthenticated = true,
                            offlineMode = false,
                            user = user,
                            route = AppRoute.MAIN,
                            activeTab = AppTab.RESEARCH,
                            authError = null
                        )
                    }
                    syncWorkspace(silent = false)
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(authBusy = false, authError = err.message ?: "Guest entry failed")
                    }
                }
        }
    }

    fun signOut() {
        stopSpeaking()
        viewModelScope.launch {
            runCatching { MclmNativeBridge.signOut() }
            sessionManager.clearSession()
            _uiState.update {
                it.copy(
                    isAuthenticated = false,
                    user = null,
                    tracks = emptyList(),
                    papers = emptyList(),
                    surveys = emptyList(),
                    folders = emptyList(),
                    documents = emptyList(),
                    activeFolderId = null,
                    activePaper = null,
                    activeDoc = null,
                    commandOpen = false,
                    settingsOpen = false,
                    statusBanner = null,
                    route = AppRoute.AUTH
                )
            }
        }
    }

    fun syncWorkspace(silent: Boolean = false) {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    syncing = true,
                    statusBanner = if (silent) it.statusBanner else null
                )
            }
            runCatching { MclmNativeBridge.syncWorkspace() }
                .onSuccess { report ->
                    val snap = runCatching { MclmNativeBridge.getCachedWorkspace() }.getOrNull()
                    val cacheSize = runCatching { MclmNativeBridge.getCacheSizeBytes() }.getOrDefault(_uiState.value.cacheSizeBytes)
                    _uiState.update {
                        it.copy(
                            syncing = false,
                            offlineMode = report.failed >= 5,
                            tracks = snap?.tracks ?: it.tracks,
                            papers = snap?.papers ?: it.papers,
                            surveys = snap?.surveys ?: it.surveys,
                            folders = snap?.folders ?: it.folders,
                            documents = snap?.documents ?: it.documents,
                            lastSyncedAt = snap?.lastSyncedAt ?: report.completedAt,
                            cacheSizeBytes = cacheSize,
                            statusBanner = when {
                                report.failed > 0 && report.errorMessage != null ->
                                    "Partial sync (${report.failed} failed) · ${report.errorMessage.take(70)}"
                                silent -> null
                                else -> "Synced · ${report.tracksCount} tracks · ${report.papersCount} papers · ${report.documentsCount} docs"
                            }
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(
                            syncing = false,
                            offlineMode = true,
                            statusBanner = "Offline · ${err.message ?: "Using cached copy"}"
                        )
                    }
                }
        }
    }

    fun clearStatusBanner() = _uiState.update { it.copy(statusBanner = null) }

    fun setActiveTab(tab: AppTab) = _uiState.update {
        it.copy(activeTab = tab, route = AppRoute.MAIN, activePaper = null, activeDoc = null)
    }

    fun setResearchSubTab(sub: ResearchSubTab) = _uiState.update {
        it.copy(researchSubTab = sub)
    }

    fun setActiveFolder(folderId: String?) = _uiState.update {
        it.copy(activeFolderId = folderId)
    }

    fun openPaper(paper: NativePaper) = _uiState.update {
        it.copy(activeTab = AppTab.RESEARCH, activePaper = paper, route = AppRoute.PAPER_DETAIL, commandOpen = false)
    }

    fun closePaper() {
        stopSpeaking()
        _uiState.update { it.copy(activePaper = null, route = AppRoute.MAIN) }
    }

    fun openDocument(doc: NativeLibraryDoc) = _uiState.update {
        it.copy(
            activeTab = AppTab.LIBRARY,
            activeDoc = doc,
            activeFolderId = doc.folderId ?: it.activeFolderId,
            route = AppRoute.READER,
            commandOpen = false
        )
    }

    fun closeReader() {
        stopSpeaking()
        viewModelScope.launch {
            val cacheSize = runCatching { MclmNativeBridge.getCacheSizeBytes() }.getOrDefault(_uiState.value.cacheSizeBytes)
            _uiState.update { it.copy(activeDoc = null, route = AppRoute.MAIN, cacheSizeBytes = cacheSize) }
        }
    }

    fun setCommandOpen(open: Boolean) = _uiState.update { it.copy(commandOpen = open) }
    fun setSettingsOpen(open: Boolean) = _uiState.update { it.copy(settingsOpen = open) }

    fun cycleTheme() {
        val next = _uiState.value.themeMode.next()
        setTheme(next)
    }

    fun setTheme(mode: ThemeMode) {
        sessionManager.themeMode = mode.id
        _uiState.update { it.copy(themeMode = mode) }
    }

    fun setReaderTheme(id: String) {
        sessionManager.readerThemeId = id
        _uiState.update { it.copy(readerThemeId = id) }
    }

    fun setDynamicColor(enabled: Boolean) {
        sessionManager.dynamicColorEnabled = enabled
        _uiState.update { it.copy(dynamicColorEnabled = enabled) }
    }

    fun clearFileCache() {
        viewModelScope.launch {
            runCatching { MclmNativeBridge.clearFileCache() }
            val snap = runCatching { MclmNativeBridge.getCachedWorkspace() }.getOrNull()
            _uiState.update {
                it.copy(
                    cacheSizeBytes = 0L,
                    documents = snap?.documents ?: it.documents,
                    statusBanner = "Offline PDF/DOCX file cache cleared."
                )
            }
        }
    }

    fun shareBackupJson() {
        viewModelScope.launch {
            runCatching {
                val json = MclmNativeBridge.exportBackupJson()
                val ctx = getApplication<Application>()
                val exportDir = File(ctx.cacheDir, "exports").apply { mkdirs() }
                val file = File(exportDir, "mclm-backup-${System.currentTimeMillis() / 1000}.json")
                file.writeText(json)
                val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "application/json"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                ctx.startActivity(Intent.createChooser(send, "Share Project McLM JSON Backup").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }.onFailure { err ->
                _uiState.update { it.copy(statusBanner = "Backup failed: ${err.message}") }
            }
        }
    }

    fun shareText(title: String, body: String) {
        runCatching {
            val ctx = getApplication<Application>()
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, body)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(Intent.createChooser(send, title).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    fun openExternalUrl(rawUrl: String) {
        val url = rawUrl.trim().let {
            if (it.startsWith("http://") || it.startsWith("https://")) it else "https://$it"
        }
        runCatching {
            val ctx = getApplication<Application>()
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(intent)
        }
    }

    fun shareCachedFile(path: String, mimeType: String = "*/*") {
        runCatching {
            val ctx = getApplication<Application>()
            val file = File(path)
            if (!file.exists()) return
            val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            ctx.startActivity(Intent.createChooser(send, "Share ${file.name}").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    fun speakText(text: String) {
        val cleaned = text.trim().take(3800)
        if (cleaned.isEmpty()) return
        if (_uiState.value.ttsSpeaking) {
            stopSpeaking()
            return
        }
        val ctx = getApplication<Application>()
        if (tts == null) {
            tts = TextToSpeech(ctx) { status ->
                ttsReady = status == TextToSpeech.SUCCESS
                if (ttsReady) {
                    tts?.language = Locale.US
                    tts?.speak(cleaned, TextToSpeech.QUEUE_FLUSH, null, "mclm_tts")
                    _uiState.update { it.copy(ttsSpeaking = true) }
                }
            }
        } else if (ttsReady) {
            tts?.speak(cleaned, TextToSpeech.QUEUE_FLUSH, null, "mclm_tts")
            _uiState.update { it.copy(ttsSpeaking = true) }
        }
    }

    fun stopSpeaking() {
        runCatching { tts?.stop() }
        _uiState.update { it.copy(ttsSpeaking = false) }
    }

    override fun onCleared() {
        runCatching {
            tts?.stop()
            tts?.shutdown()
        }
        super.onCleared()
    }
}
