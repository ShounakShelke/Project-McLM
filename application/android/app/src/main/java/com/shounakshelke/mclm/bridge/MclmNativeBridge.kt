package com.shounakshelke.mclm.bridge

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Safe Kotlin coroutine wrapper over UniFFI-generated `uniffi.mclm_ffi.*` bindings.
 * When `./gradlew assembleDebug` runs, `generateUniffiBindings` emits the exact JNA
 * classes into `app/build/generated/uniffi/`.
 */
data class NativeUser(
    val id: String,
    val email: String,
    val displayName: String,
    val theme: String,
    val readingMode: Boolean
)

data class NativeSessionStatus(
    val isAuthenticated: Boolean,
    val offlineMode: Boolean,
    val user: NativeUser?,
    val pendingSyncCount: Int
)

data class NativeDocMeta(
    val id: String,
    val title: String,
    val fileType: String,
    val folder: String,
    val fileSizeBytes: Long,
    val isStarred: Boolean,
    val lastPageIndex: Int,
    val updatedAt: String
)

data class NativeDocSnapshot(
    val docId: String,
    val title: String,
    val markdown: String,
    val wordCount: Int,
    val canUndo: Boolean,
    val canRedo: Boolean,
    val headings: List<String>
)

data class NativeSyncReport(
    val pushed: Int,
    val pulled: Int,
    val conflictsResolved: Int,
    val failed: Int,
    val completedAt: String
)

object MclmNativeBridge {
    private val libraryLoaded: Boolean by lazy {
        runCatching { System.loadLibrary("mclm_ffi") }.isSuccess
    }

    fun isAvailable(): Boolean = libraryLoaded

    suspend fun initApp(
        dbPath: String,
        filesDir: String,
        supabaseUrl: String,
        supabaseKey: String,
        cachedRefreshToken: String?
    ): NativeSessionStatus = withContext(Dispatchers.IO) {
        if (!libraryLoaded) {
            return@withContext NativeSessionStatus(
                isAuthenticated = !cachedRefreshToken.isNullOrBlank(),
                offlineMode = true,
                user = null,
                pendingSyncCount = 0
            )
        }
        val res = uniffi.mclm_ffi.initApp(
            dbPath,
            filesDir,
            supabaseUrl,
            supabaseKey,
            cachedRefreshToken
        )
        NativeSessionStatus(
            isAuthenticated = res.isAuthenticated,
            offlineMode = res.offlineMode,
            user = res.user?.let {
                NativeUser(it.id, it.email, it.displayName, it.theme, it.readingMode)
            },
            pendingSyncCount = res.pendingSyncCount.toInt()
        )
    }

    suspend fun signIn(email: String, password: String): NativeUser = withContext(Dispatchers.IO) {
        val u = uniffi.mclm_ffi.authSignIn(email, password)
        NativeUser(u.id, u.email, u.displayName, u.theme, u.readingMode)
    }

    suspend fun signUp(email: String, password: String, displayName: String): NativeUser =
        withContext(Dispatchers.IO) {
            val u = uniffi.mclm_ffi.authSignUp(email, password, displayName)
            NativeUser(u.id, u.email, u.displayName, u.theme, u.readingMode)
        }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        if (libraryLoaded) uniffi.mclm_ffi.authSignOut()
    }

    suspend fun listDocuments(query: String? = null, folder: String? = null): List<NativeDocMeta> =
        withContext(Dispatchers.IO) {
            if (!libraryLoaded) return@withContext emptyList()
            uniffi.mclm_ffi.listDocuments(
                uniffi.mclm_ffi.FfiDocFilter(
                    query = query,
                    folder = folder,
                    fileType = null,
                    starredOnly = false
                )
            ).map {
                NativeDocMeta(
                    id = it.id,
                    title = it.title,
                    fileType = it.fileType,
                    folder = it.folder,
                    fileSizeBytes = it.fileSizeBytes,
                    isStarred = it.isStarred,
                    lastPageIndex = it.lastPageIndex,
                    updatedAt = it.updatedAt
                )
            }
        }

    suspend fun syncNow(): NativeSyncReport = withContext(Dispatchers.IO) {
        val r = uniffi.mclm_ffi.syncNow()
        NativeSyncReport(
            pushed = r.pushed.toInt(),
            pulled = r.pulled.toInt(),
            conflictsResolved = r.conflictsResolved.toInt(),
            failed = r.failed.toInt(),
            completedAt = r.completedAt
        )
    }

    suspend fun openDocument(docId: String): NativeDocSnapshot = withContext(Dispatchers.IO) {
        val s = uniffi.mclm_ffi.docOpen(docId)
        NativeDocSnapshot(
            s.docId, s.title, s.markdown, s.wordCount.toInt(), s.canUndo, s.canRedo, s.headings
        )
    }

    suspend fun saveDocumentAndQueueSync(docId: String) = withContext(Dispatchers.IO) {
        if (libraryLoaded) uniffi.mclm_ffi.docSaveAndQueueSync(docId)
    }
}
