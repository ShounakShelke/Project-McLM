package com.shounakshelke.mclm.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.shounakshelke.mclm.ui.auth.AuthScreen
import com.shounakshelke.mclm.ui.doc.DocEditorScreen
import com.shounakshelke.mclm.ui.home.HomeDashboardScreen
import com.shounakshelke.mclm.ui.pdf.PdfReaderScreen
import com.shounakshelke.mclm.ui.settings.SettingsScreen
import com.shounakshelke.mclm.ui.splash.SplashScreen
import com.shounakshelke.mclm.viewmodel.AppRoute
import com.shounakshelke.mclm.viewmodel.MclmViewModel

@Composable
fun MclmAppRoot(viewModel: MclmViewModel) {
    val state by viewModel.uiState.collectAsState()

    AnimatedContent(
        targetState = state.route,
        transitionSpec = {
            fadeIn(animationSpec = tween(250)) togetherWith fadeOut(animationSpec = tween(200))
        },
        label = "mclmRoute"
    ) { route ->
        when (route) {
            AppRoute.SPLASH -> SplashScreen()
            AppRoute.AUTH -> AuthScreen(
                busy = state.authBusy,
                error = state.authError,
                onSignIn = viewModel::signIn,
                onSignUp = viewModel::signUp
            )
            AppRoute.HOME -> HomeDashboardScreen(
                state = state,
                onSearchChange = viewModel::updateSearch,
                onOpenDoc = viewModel::openDocument,
                onSync = viewModel::syncNow,
                onNavigate = viewModel::navigate
            )
            AppRoute.PDF_READER -> PdfReaderScreen(
                doc = state.activeDoc,
                onBack = { viewModel.navigate(AppRoute.HOME) }
            )
            AppRoute.DOC_EDITOR -> DocEditorScreen(
                doc = state.activeDoc,
                onBack = { viewModel.navigate(AppRoute.HOME) }
            )
            AppRoute.SETTINGS -> SettingsScreen(
                state = state,
                onThemeChange = viewModel::setTheme,
                onDynamicColorChange = viewModel::setDynamicColor,
                onSync = viewModel::syncNow,
                onSignOut = viewModel::signOut,
                onBack = { viewModel.navigate(AppRoute.HOME) }
            )
        }
    }
}
