package com.shounakshelke.mclm.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.auth.AuthScreen
import com.shounakshelke.mclm.ui.components.FloatingBottomDock
import com.shounakshelke.mclm.ui.components.GridBackdrop
import com.shounakshelke.mclm.ui.components.MclmTopBar
import com.shounakshelke.mclm.ui.library.LibraryScreen
import com.shounakshelke.mclm.ui.reader.ReaderScreen
import com.shounakshelke.mclm.ui.research.PaperDetailScreen
import com.shounakshelke.mclm.ui.research.ResearchScreen
import com.shounakshelke.mclm.ui.sheets.CommandPaletteSheet
import com.shounakshelke.mclm.ui.sheets.FourBInstructSheet
import com.shounakshelke.mclm.ui.splash.SplashScreen
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.AppRoute
import com.shounakshelke.mclm.viewmodel.AppTab
import com.shounakshelke.mclm.viewmodel.MclmViewModel

@Composable
fun MclmAppRoot(viewModel: MclmViewModel) {
    val state by viewModel.uiState.collectAsState()
    val p = MclmColors.current

    // Native Android Back stack handling matching web's LIFO useBackNavigation
    BackHandler(enabled = state.commandOpen || state.settingsOpen || state.route == AppRoute.READER || state.route == AppRoute.PAPER_DETAIL || (state.route == AppRoute.MAIN && state.activeTab == AppTab.LIBRARY && state.activeFolderId != null)) {
        when {
            state.commandOpen -> viewModel.setCommandOpen(false)
            state.settingsOpen -> viewModel.setSettingsOpen(false)
            state.route == AppRoute.READER -> viewModel.closeReader()
            state.route == AppRoute.PAPER_DETAIL -> viewModel.closePaper()
            state.route == AppRoute.MAIN && state.activeTab == AppTab.LIBRARY && state.activeFolderId != null -> {
                val parent = state.folders.firstOrNull { it.id == state.activeFolderId }?.parentId
                viewModel.setActiveFolder(parent)
            }
        }
    }

    AnimatedContent(
        targetState = state.route,
        transitionSpec = { fadeIn(tween(220)) togetherWith fadeOut(tween(180)) },
        label = "mclmRoute"
    ) { route ->
        when (route) {
            AppRoute.SPLASH -> SplashScreen()

            AppRoute.AUTH -> AuthScreen(
                themeMode = state.themeMode,
                busy = state.authBusy,
                error = state.authError,
                onCycleTheme = viewModel::cycleTheme,
                onSignInShounak = viewModel::signInShounak,
                onEnterGuest = viewModel::enterGuest
            )

            AppRoute.MAIN -> GridBackdrop {
                Column(modifier = Modifier.fillMaxSize()) {
                    MclmTopBar(
                        isAdmin = state.isAdmin,
                        syncing = state.syncing,
                        themeMode = state.themeMode,
                        onHomeClick = { viewModel.setActiveTab(AppTab.RESEARCH) },
                        onSync = { viewModel.syncWorkspace(silent = false) },
                        onOpenCommand = { viewModel.setCommandOpen(true) },
                        onOpenSettings = { viewModel.setSettingsOpen(true) },
                        onCycleTheme = viewModel::cycleTheme
                    )

                    if (!state.statusBanner.isNullOrBlank()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 6.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(p.elevated)
                                .border(1.dp, p.accent.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 12.dp, vertical = 7.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                state.statusBanner!!,
                                fontSize = 11.sp,
                                color = p.textPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            Icon(
                                Icons.Rounded.Close,
                                contentDescription = "Dismiss",
                                tint = p.textSecondary,
                                modifier = Modifier
                                    .size(16.dp)
                                    .clickable { viewModel.clearStatusBanner() }
                            )
                        }
                    }

                    Box(modifier = Modifier.weight(1f)) {
                        when (state.activeTab) {
                            AppTab.RESEARCH -> ResearchScreen(
                                state = state,
                                onSubTabChange = viewModel::setResearchSubTab,
                                onOpenPaper = viewModel::openPaper,
                                onOpenUrl = viewModel::openExternalUrl
                            )
                            AppTab.LIBRARY -> LibraryScreen(
                                state = state,
                                onSelectFolder = viewModel::setActiveFolder,
                                onOpenDoc = viewModel::openDocument
                            )
                        }

                        FloatingBottomDock(
                            activeTab = state.activeTab,
                            onSelectTab = viewModel::setActiveTab,
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .navigationBarsPadding()
                        )
                    }
                }
            }

            AppRoute.PAPER_DETAIL -> {
                val paper = state.activePaper
                if (paper != null) {
                    PaperDetailScreen(
                        paper = paper,
                        tracks = state.tracks,
                        ttsSpeaking = state.ttsSpeaking,
                        onBack = viewModel::closePaper,
                        onOpenUrl = viewModel::openExternalUrl,
                        onSpeak = viewModel::speakText,
                        onShare = viewModel::shareText
                    )
                }
            }

            AppRoute.READER -> {
                val doc = state.activeDoc
                if (doc != null) {
                    ReaderScreen(
                        doc = doc,
                        folders = state.folders,
                        readerThemeId = state.readerThemeId,
                        ttsSpeaking = state.ttsSpeaking,
                        onSelectReaderTheme = viewModel::setReaderTheme,
                        onBack = viewModel::closeReader,
                        onSpeak = viewModel::speakText,
                        onShareFile = { path -> viewModel.shareCachedFile(path) },
                        onOpenUrl = viewModel::openExternalUrl
                    )
                }
            }
        }
    }

    if (state.commandOpen) {
        CommandPaletteSheet(
            state = state,
            onDismiss = { viewModel.setCommandOpen(false) },
            onSelectTab = viewModel::setActiveTab,
            onOpenPaper = viewModel::openPaper,
            onOpenDoc = viewModel::openDocument,
            onSync = { viewModel.syncWorkspace(silent = false) },
            onOpenSettings = { viewModel.setSettingsOpen(true) }
        )
    }

    if (state.settingsOpen) {
        FourBInstructSheet(
            state = state,
            onDismiss = { viewModel.setSettingsOpen(false) },
            onOpenCommand = { viewModel.setCommandOpen(true) },
            onThemeChange = viewModel::setTheme,
            onDynamicColorChange = viewModel::setDynamicColor,
            onSync = { viewModel.syncWorkspace(silent = false) },
            onShareBackup = viewModel::shareBackupJson,
            onClearCache = viewModel::clearFileCache,
            onOpenUrl = viewModel::openExternalUrl,
            onSignOut = viewModel::signOut
        )
    }
}
