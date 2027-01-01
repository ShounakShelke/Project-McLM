package com.shounakshelke.mclm.bridge

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

data class NativeUser(
    val id: String,
    val email: String,
    val displayName: String,
    val role: String, // "shounak" | "guest"
    val isAdmin: Boolean,
    val theme: String
)

data class NativeSessionStatus(
    val isAuthenticated: Boolean,
    val offlineMode: Boolean,
    val role: String?,
    val user: NativeUser?,
    val refreshedToken: String?
)

data class NativeSignInResult(
    val user: NativeUser,
    val refreshToken: String
)

data class NativeTrack(
    val id: String,
    val name: String,
    val description: String,
    val isActive: Boolean,
    val sortOrder: Int,
    val createdAt: String
)

data class ExternalLinkItem(
    val id: String,
    val label: String,
    val url: String
)

data class BenchmarkRunItem(
    val id: String,
    val name: String,
    val aurocMean: Double?,
    val aurocStd: Double?,
    val f1Mean: Double?,
    val f1Std: Double?,
    val precision: Double?,
    val recall: Double?,
    val latencyMs: Double?,
    val pValue: Double?,
    val notes: String
)

data class BenchmarkSuiteItem(
    val dataset: String,
    val model: String,
    val verifier: String,
    val hardware: String,
    val seeds: List<Int>,
    val samplesRaw: Int?,
    val samplesAudited: Int?,
    val samplesRemoved: Int?,
    val bootstrapIterations: Int?,
    val notes: String,
    val runs: List<BenchmarkRunItem>
)

data class NativePaper(
    val id: String,
    val trackId: String,
    val code: String,
    val title: String,
    val status: String,
    val targetVenue: String,
    val paperUrl: String,
    val benchmarkName: String,
    val benchmarkUrl: String,
    val repoUrl: String,
    val colabUrl: String,
    val driveUrl: String,
    val githubUrl: String,
    val overleafUrl: String,
    val datasetNotes: String,
    val methodologyNotes: String,
    val linksJson: String,
    val benchmarkJson: String,
    val updatedAt: String
) {
    fun parsedLinks(): List<ExternalLinkItem> = runCatching {
        val arr = JSONArray(linksJson.ifBlank { "[]" })
        buildList {
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val url = obj.optString("url").trim()
                if (url.isNotEmpty()) {
                    add(
                        ExternalLinkItem(
                            id = obj.optString("id", "link-$i"),
                            label = obj.optString("label", "Link").ifBlank { "Link" },
                            url = url
                        )
                    )
                }
            }
        }
    }.getOrDefault(emptyList())

    fun parsedBenchmark(): BenchmarkSuiteItem = runCatching {
        val obj = JSONObject(benchmarkJson.ifBlank { "{}" })
        val seedsArr = obj.optJSONArray("seeds")
        val seeds = buildList {
            if (seedsArr != null) {
                for (i in 0 until seedsArr.length()) {
                    val v = seedsArr.optInt(i, Int.MIN_VALUE)
                    if (v != Int.MIN_VALUE) add(v)
                }
            }
        }
        val runsArr = obj.optJSONArray("runs") ?: JSONArray()
        val runs = buildList {
            for (i in 0 until runsArr.length()) {
                val r = runsArr.optJSONObject(i) ?: continue
                fun optD(key: String): Double? {
                    if (!r.has(key) || r.isNull(key)) return null
                    val v = r.optDouble(key, Double.NaN)
                    return if (v.isFinite()) v else null
                }
                add(
                    BenchmarkRunItem(
                        id = r.optString("id", "run-$i"),
                        name = r.optString("name", "Run ${i + 1}"),
                        aurocMean = optD("auroc_mean"),
                        aurocStd = optD("auroc_std"),
                        f1Mean = optD("f1_mean"),
                        f1Std = optD("f1_std"),
                        precision = optD("precision"),
                        recall = optD("recall"),
                        latencyMs = optD("latency_ms"),
                        pValue = optD("p_value_vs_baseline"),
                        notes = r.optString("notes", "")
                    )
                )
            }
        }
        fun optI(key: String): Int? = if (!obj.has(key) || obj.isNull(key)) null else obj.optInt(key)
        BenchmarkSuiteItem(
            dataset = obj.optString("dataset", ""),
            model = obj.optString("model", ""),
            verifier = obj.optString("verifier", ""),
            hardware = obj.optString("hardware", ""),
            seeds = seeds,
            samplesRaw = optI("samples_raw"),
            samplesAudited = optI("samples_audited"),
            samplesRemoved = optI("samples_removed"),
            bootstrapIterations = optI("bootstrap_iterations"),
            notes = obj.optString("notes", ""),
            runs = runs
        )
    }.getOrDefault(
        BenchmarkSuiteItem("", "", "", "", emptyList(), null, null, null, null, "", emptyList())
    )

    fun toBibtex(): String {
        val key = code.ifBlank { id }.lowercase().replace(Regex("[^a-z0-9]+"), "_").trim('_').ifBlank { "paper" }
        val year = updatedAt.take(4).takeIf { it.length == 4 && it.all(Char::isDigit) } ?: "2026"
        return buildString {
            appendLine("@article{$key,")
            appendLine("  title = {${title.ifBlank { "Untitled Paper" }}},")
            if (targetVenue.isNotBlank()) appendLine("  journal = {$targetVenue},")
            appendLine("  year = {$year},")
            if (paperUrl.isNotBlank()) appendLine("  url = {$paperUrl},")
            append("}")
        }
    }
}

data class NativeSurvey(
    val id: String,
    val trackId: String,
    val title: String,
    val url: String,
    val status: String,
    val zoteroKey: String,
    val takeaways: String,
    val updatedAt: String
)

data class NativeFolder(
    val id: String,
    val name: String,
    val category: String,
    val parentId: String?,
    val colorTag: String?,
    val createdAt: String,
    val updatedAt: String
)

data class NativeLibraryDoc(
    val id: String,
    val folderId: String?,
    val title: String,
    val filename: String,
    val fileType: String, // "pdf" | "docx" | "md"
    val contentText: String,
    val storagePath: String?,
    val publicUrl: String?,
    val fileSizeBytes: Long,
    val isPublic: Boolean,
    val summary: String,
    val localPath: String?,
    val createdAt: String,
    val updatedAt: String
)

data class NativeWorkspaceSnapshot(
    val tracks: List<NativeTrack> = emptyList(),
    val papers: List<NativePaper> = emptyList(),
    val surveys: List<NativeSurvey> = emptyList(),
    val folders: List<NativeFolder> = emptyList(),
    val documents: List<NativeLibraryDoc> = emptyList(),
    val lastSyncedAt: String? = null
)

data class NativeSyncReport(
    val tracksCount: Int,
    val papersCount: Int,
    val surveysCount: Int,
    val foldersCount: Int,
    val documentsCount: Int,
    val failed: Int,
    val errorMessage: String?,
    val completedAt: String
)

data class NativeReadBlock(
    val kind: String, // "heading" | "paragraph" | "bullet" | "numbered" | "quote" | "code" | "divider"
    val level: Int,
    val text: String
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
        cachedRefreshToken: String?,
        cachedRole: String?
    ): NativeSessionStatus = withContext(Dispatchers.IO) {
        if (!libraryLoaded) {
            return@withContext NativeSessionStatus(
                isAuthenticated = false,
                offlineMode = true,
                role = null,
                user = null,
                refreshedToken = null
            )
        }
        val res = uniffi.mclm_ffi.initApp(
            dbPath = dbPath,
            filesDir = filesDir,
            supabaseUrl = supabaseUrl,
            supabaseKey = supabaseKey,
            cachedRefreshToken = cachedRefreshToken,
            cachedRole = cachedRole
        )
        NativeSessionStatus(
            isAuthenticated = res.isAuthenticated,
            offlineMode = res.offlineMode,
            role = res.role,
            user = res.user?.let {
                NativeUser(it.id, it.email, it.displayName, it.role, it.isAdmin, it.theme)
            },
            refreshedToken = res.refreshedToken
        )
    }

    suspend fun signInAdmin(email: String, password: String): NativeSignInResult =
        withContext(Dispatchers.IO) {
            val res = uniffi.mclm_ffi.authSignInAdmin(email, password)
            NativeSignInResult(
                user = NativeUser(
                    id = res.user.id,
                    email = res.user.email,
                    displayName = res.user.displayName,
                    role = res.user.role,
                    isAdmin = res.user.isAdmin,
                    theme = res.user.theme
                ),
                refreshToken = res.refreshToken
            )
        }

    suspend fun enterGuest(): NativeUser = withContext(Dispatchers.IO) {
        val u = uniffi.mclm_ffi.authEnterGuest()
        NativeUser(u.id, u.email, u.displayName, u.role, u.isAdmin, u.theme)
    }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        if (libraryLoaded) uniffi.mclm_ffi.authSignOut()
    }

    suspend fun syncWorkspace(): NativeSyncReport = withContext(Dispatchers.IO) {
        val r = uniffi.mclm_ffi.syncWorkspace()
        NativeSyncReport(
            tracksCount = r.tracksCount.toInt(),
            papersCount = r.papersCount.toInt(),
            surveysCount = r.surveysCount.toInt(),
            foldersCount = r.foldersCount.toInt(),
            documentsCount = r.documentsCount.toInt(),
            failed = r.failed.toInt(),
            errorMessage = r.errorMessage,
            completedAt = r.completedAt
        )
    }

    suspend fun getCachedWorkspace(): NativeWorkspaceSnapshot = withContext(Dispatchers.IO) {
        if (!libraryLoaded) return@withContext NativeWorkspaceSnapshot()
        val s = uniffi.mclm_ffi.getCachedWorkspace()
        NativeWorkspaceSnapshot(
            tracks = s.tracks.map {
                NativeTrack(it.id, it.name, it.description, it.isActive, it.sortOrder, it.createdAt)
            },
            papers = s.papers.map {
                NativePaper(
                    id = it.id,
                    trackId = it.trackId,
                    code = it.code,
                    title = it.title,
                    status = it.status,
                    targetVenue = it.targetVenue,
                    paperUrl = it.paperUrl,
                    benchmarkName = it.benchmarkName,
                    benchmarkUrl = it.benchmarkUrl,
                    repoUrl = it.repoUrl,
                    colabUrl = it.colabUrl,
                    driveUrl = it.driveUrl,
                    githubUrl = it.githubUrl,
                    overleafUrl = it.overleafUrl,
                    datasetNotes = it.datasetNotes,
                    methodologyNotes = it.methodologyNotes,
                    linksJson = it.linksJson,
                    benchmarkJson = it.benchmarkJson,
                    updatedAt = it.updatedAt
                )
            },
            surveys = s.surveys.map {
                NativeSurvey(
                    it.id, it.trackId, it.title, it.url, it.status, it.zoteroKey, it.takeaways, it.updatedAt
                )
            },
            folders = s.folders.map {
                NativeFolder(it.id, it.name, it.category, it.parentId, it.colorTag, it.createdAt, it.updatedAt)
            },
            documents = s.documents.map {
                NativeLibraryDoc(
                    id = it.id,
                    folderId = it.folderId,
                    title = it.title,
                    filename = it.filename,
                    fileType = it.fileType,
                    contentText = it.contentText,
                    storagePath = it.storagePath,
                    publicUrl = it.publicUrl,
                    fileSizeBytes = it.fileSizeBytes,
                    isPublic = it.isPublic,
                    summary = it.summary,
                    localPath = it.localPath,
                    createdAt = it.createdAt,
                    updatedAt = it.updatedAt
                )
            },
            lastSyncedAt = s.lastSyncedAt
        )
    }

    suspend fun ensureLibraryFileCached(docId: String): String = withContext(Dispatchers.IO) {
        uniffi.mclm_ffi.ensureLibraryFileCached(docId)
    }

    suspend fun parseDocBlocks(docId: String): List<NativeReadBlock> = withContext(Dispatchers.IO) {
        uniffi.mclm_ffi.parseDocBlocks(docId).map {
            NativeReadBlock(it.kind, it.level.toInt(), it.text)
        }
    }

    suspend fun extractPdfReflow(localPath: String, page: Int): List<NativeReadBlock> =
        withContext(Dispatchers.IO) {
            uniffi.mclm_ffi.extractPdfReflow(localPath, page.coerceAtLeast(0).toUInt()).map {
                NativeReadBlock(it.kind, it.level.toInt(), it.text)
            }
        }

    suspend fun exportBackupJson(): String = withContext(Dispatchers.IO) {
        uniffi.mclm_ffi.exportWorkspaceBackupJson()
    }

    suspend fun getCacheSizeBytes(): Long = withContext(Dispatchers.IO) {
        if (!libraryLoaded) 0L else uniffi.mclm_ffi.getCacheSizeBytes()
    }

    suspend fun clearFileCache() = withContext(Dispatchers.IO) {
        if (libraryLoaded) uniffi.mclm_ffi.clearFileCache()
    }
}
