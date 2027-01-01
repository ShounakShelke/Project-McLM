package com.shounakshelke.mclm

import android.app.Application

class MclmApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Rust mclm_ffi initializes asynchronously during the 1-1.5s kinetic splash screen
        // so cold start never blocks the main thread.
    }
}
