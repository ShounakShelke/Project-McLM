package com.shounakshelke.mclm.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.shounakshelke.mclm.BuildConfig
import com.shounakshelke.mclm.bridge.MclmNativeBridge
import com.shounakshelke.mclm.bridge.NativeDocMeta
import com.shounakshelke.mclm.bridge.NativeUser
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File

enum class AppRoute { SPLASH, AUTH, HOME, PDF_READER, DOC_EDITOR, SETTINGS }
enum class ThemeMode(val id: String, val label: String) {
    AMOLED("amoled", "AMOLED Dark"),
    LIGHT("light", "Light"),
    EINK("eink", "E-Ink Paper")
}

data class MclmUiState(
    val route: AppRoute = AppRoute.SPLASH,
    val isAuthenticated: Boolean = false,
    val offlineMode: Boolean = false,
    val user: NativeUser? = null,
    val documents: List<NativeDocMeta> = emptyList(),
    val activeDoc: NativeDocMeta? = null,
    val searchQuery: String = "",
    val pendingSyncCount: Int = 0,
    val syncing: Boolean = false,
    val authBusy: Boolean = false,
    val authError: String? = null,
    val themeMode: ThemeMode = ThemeMode.AMOLED,
    val dynamicColorEnabled: Boolean = false,
    val statusBanner: String? = null
)

class MclmViewModel(app: Application) : AndroidViewModel(app) {
    private val sessionManager = SessionManager(app)
    private val _uiState = MutableStateFlow(
        MclmUiState(
            themeMode = ThemeMode.entries.firstOrNull { it.id == sessionManager.themeMode }
                ?: ThemeMode.AMOLED,
            dynamicColorEnabled = sessionManager.dynamicColorEnabled
        )
    )
    val uiState: StateFlow<MclmUiState> = _uiState.asStateFlow()

    init {
        bootApp()
    }

    private fun bootApp() {
        viewModelScope.launch {
            val startMs = System.currentTimeMillis()
            val ctx = getApplication<Application>()
            val dbPath = File(ctx.filesDir, "mclm_cache.sqlite").absolutePath
            val filesDir = File(ctx.filesDir, "mclm-files").apply { mkdirs() }.absolutePath

            val status = runCatching {
                MclmNativeBridge.initApp(
                    dbPath = dbPath,
                    filesDir = filesDir,
                    supabaseUrl = BuildConfig.SUPABASE_URL,
                    supabaseKey = BuildConfig.SUPABASE_ANON_KEY,
                    cachedRefreshToken = sessionManager.refreshToken
                )
            }.getOrNull()

            // Respect 1.0–1.5s kinetic splash budget without blocking on slow networks
            val elapsed = System.currentTimeMillis() - startMs
            if (elapsed < 1100L) delay(1100L - elapsed)

            val authed = status?.isAuthenticated == true
            val docs = if (authed) runCatching { MclmNativeBridge.listDocuments() }.getOrDefault(emptyList()) else emptyList()

            _uiState.update {
                it.copy(
                    route = if (authed) AppRoute.HOME else AppRoute.AUTH,
                    isAuthenticated = authed,
                    offlineMode = status?.offlineMode == true,
                    user = status?.user,
                    documents = docs,
                    pendingSyncCount = status?.pendingSyncCount ?: 0
                )
            }
        }
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            runCatching { MclmNativeBridge.signIn(email.trim(), password) }
                .onSuccess { user ->
                    val docs = runCatching { MclmNativeBridge.listDocuments() }.getOrDefault(emptyList())
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            isAuthenticated = true,
                            user = user,
                            documents = docs,
                            route = AppRoute.HOME
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(authBusy = false, authError = err.message ?: "Sign-in failed")
                    }
                }
        }
    }

    fun signUp(email: String, password: String, displayName: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            runCatching { MclmNativeBridge.signUp(email.trim(), password, displayName.trim()) }
                .onSuccess { user ->
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            isAuthenticated = true,
                            user = user,
                            route = AppRoute.HOME
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(authBusy = false, authError = err.message ?: "Sign-up failed")
                    }
                }
        }
    }

    fun signOut() {
        viewModelScope.launch {
            runCatching { MclmNativeBridge.signOut() }
            sessionManager.clearSession()
            _uiState.update {
                it.copy(
                    isAuthenticated = false,
                    user = null,
                    documents = emptyList(),
                    activeDoc = null,
                    route = AppRoute.AUTH
                )
            }
        }
    }

    fun syncNow() {
        viewModelScope.launch {
            _uiState.update { it.copy(syncing = true, statusBanner = null) }
            runCatching { MclmNativeBridge.syncNow() }
                .onSuccess { report ->
                    val docs = runCatching { MclmNativeBridge.listDocuments() }.getOrDefault(_uiState.value.documents)
                    _uiState.update {
                        it.copy(
                            syncing = false,
                            documents = docs,
                            statusBanner = "Synced · ${report.pushed} pushed, ${report.pulled} pulled"
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(syncing = false, statusBanner = "Offline · ${err.message}")
                    }
                }
        }
    }

    fun updateSearch(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
        viewModelScope.launch {
            val docs = runCatching { MclmNativeBridge.listDocuments(query = query) }.getOrNull()
            if (docs != null) _uiState.update { it.copy(documents = docs) }
        }
    }

    fun openDocument(doc: NativeDocMeta) {
        val target = if (doc.fileType.equals("pdf", ignoreCase = true)) {
            AppRoute.PDF_READER
        } else {
            AppRoute.DOC_EDITOR
        }
        _uiState.update { it.copy(activeDoc = doc, route = target) }
    }

    fun navigate(route: AppRoute) {
        _uiState.update { it.copy(route = route) }
    }

    fun setTheme(mode: ThemeMode) {
        sessionManager.themeMode = mode.id
        _uiState.update { it.copy(themeMode = mode) }
    }

    fun setDynamicColor(enabled: Boolean) {
        sessionManager.dynamicColorEnabled = enabled
        _uiState.update { it.copy(dynamicColorEnabled = enabled) }
    }
}
