package com.shounakshelke.mclm

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.shounakshelke.mclm.ui.MclmAppRoot
import com.shounakshelke.mclm.ui.theme.MclmTheme
import com.shounakshelke.mclm.viewmodel.MclmViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val vm: MclmViewModel = viewModel()
            val state by vm.uiState.collectAsState()
            MclmTheme(
                themeMode = state.themeMode,
                dynamicColor = state.dynamicColorEnabled
            ) {
                MclmAppRoot(viewModel = vm)
            }
        }
    }
}
