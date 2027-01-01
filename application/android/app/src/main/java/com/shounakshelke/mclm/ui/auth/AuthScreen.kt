package com.shounakshelke.mclm.ui.auth

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FolderCopy
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shounakshelke.mclm.ui.components.BentoCard
import com.shounakshelke.mclm.ui.components.GridBackdrop
import com.shounakshelke.mclm.ui.components.KineticText
import com.shounakshelke.mclm.ui.components.LiquidGlassSurface
import com.shounakshelke.mclm.ui.components.LiveStatusDot
import com.shounakshelke.mclm.ui.components.McLMLogo
import com.shounakshelke.mclm.ui.components.ThemeCycleButton
import com.shounakshelke.mclm.ui.theme.MclmColors
import com.shounakshelke.mclm.viewmodel.ThemeMode

/**
 * Exact mobile mirror of `web/src/components/LoginPage.tsx`:
 * STRICTLY 2 PROFILES ONLY — Shounak Shelke (Admin) & Guest (Read-Only).
 */
@Composable
fun AuthScreen(
    themeMode: ThemeMode,
    busy: Boolean,
    error: String?,
    onCycleTheme: () -> Unit,
    onSignInShounak: (String, String) -> Unit,
    onEnterGuest: () -> Unit
) {
    val p = MclmColors.current
    var selectedProfile by remember { mutableStateOf("shounak") } // "shounak" | "guest"
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPass by remember { mutableStateOf(false) }

    GridBackdrop {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top chrome bar matching LoginPage.tsx
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                LiquidGlassSurface(shape = RoundedCornerShape(999.dp)) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        LiveStatusDot(color = p.accent, size = 7.dp)
                        Text(
                            "Project McLM · v3.2",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = p.textSecondary
                        )
                    }
                }
                ThemeCycleButton(themeMode = themeMode, onCycle = onCycleTheme)
            }

            // Hero Logo & Title
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(top = 6.dp)
            ) {
                McLMLogo(hero = true, width = 94.dp)
                KineticText(
                    text = "Project McLM v3.2",
                    style = MaterialTheme.typography.headlineLarge
                )
                Text(
                    text = "Native mobile companion synced live with Supabase. Read & explain research tracks, papers, benchmarks, PDFs & DOCX on the go.",
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = p.textSecondary,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 8.dp)
                )
            }

            // Hero App-Frame Profile Gate Card
            LiquidGlassSurface(
                shape = RoundedCornerShape(24.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .animateContentSize()
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    // Window chrome strip matching HeroAppFrame
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(p.base.copy(alpha = 0.85f))
                            .padding(horizontal = 14.dp, vertical = 9.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(Modifier.size(8.dp).clip(RoundedCornerShape(4.dp)).background(p.danger))
                            Box(Modifier.size(8.dp).clip(RoundedCornerShape(4.dp)).background(p.warning))
                            Box(Modifier.size(8.dp).clip(RoundedCornerShape(4.dp)).background(p.success))
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Profile Gate",
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.5.sp,
                                color = p.textSecondary
                            )
                        }
                        Text(
                            "Live Sync",
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.sp,
                            color = p.accent,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // Profile 1: Shounak Shelke (Admin)
                        ProfileSelectCard(
                            selected = selectedProfile == "shounak",
                            initials = "SS",
                            name = "Shounak Shelke",
                            badge = "Admin",
                            isAdmin = true,
                            description = "Full synced access to Tracks, Papers, Benchmarks, Surveys & all public/private Library docs.",
                            onClick = { selectedProfile = "shounak" }
                        )

                        // Profile 2: Guest (Read-Only)
                        ProfileSelectCard(
                            selected = selectedProfile == "guest",
                            initials = null,
                            name = "Guest",
                            badge = "Read-Only",
                            isAdmin = false,
                            description = "Browse live synced research tracks, papers, benchmarks, surveys & public Library docs.",
                            onClick = { selectedProfile = "guest" }
                        )

                        // Active Profile Action Panel
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(p.base.copy(alpha = 0.8f))
                                .border(1.dp, p.border, RoundedCornerShape(16.dp))
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            if (selectedProfile == "shounak") {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(Icons.Rounded.Lock, null, tint = p.accent, modifier = Modifier.size(14.dp))
                                    Text(
                                        "ADMIN SIGN-IN · SUPABASE AUTH",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = p.textSecondary
                                    )
                                }
                                OutlinedTextField(
                                    value = email,
                                    onValueChange = { email = it },
                                    label = { Text("Admin Email") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                OutlinedTextField(
                                    value = password,
                                    onValueChange = { password = it },
                                    label = { Text("Password") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    visualTransformation = if (showPass) VisualTransformation.None else PasswordVisualTransformation(),
                                    trailingIcon = {
                                        IconButton(onClick = { showPass = !showPass }) {
                                            Icon(
                                                if (showPass) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                                contentDescription = "Toggle password"
                                            )
                                        }
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                )
                                if (error != null) {
                                    Text(
                                        text = error,
                                        color = p.danger,
                                        fontSize = 11.5.sp,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(p.danger.copy(alpha = 0.12f))
                                            .border(1.dp, p.danger.copy(alpha = 0.35f), RoundedCornerShape(10.dp))
                                            .padding(10.dp)
                                    )
                                }
                                Button(
                                    onClick = { onSignInShounak(email, password) },
                                    enabled = !busy && email.isNotBlank() && password.isNotEmpty(),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = p.accent,
                                        contentColor = p.onAccent
                                    ),
                                    shape = RoundedCornerShape(13.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(48.dp)
                                ) {
                                    if (busy) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(18.dp),
                                            strokeWidth = 2.dp,
                                            color = p.onAccent
                                        )
                                    } else {
                                        Text("Sign In as Shounak Shelke", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                        Spacer(Modifier.width(6.dp))
                                        Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, modifier = Modifier.size(16.dp))
                                    }
                                }
                            } else {
                                Text(
                                    "Guest Session (Read-Only)",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.5.sp,
                                    color = p.textPrimary
                                )
                                Text(
                                    "No password required. Syncs live Supabase records in strictly view-only mode enforced by RLS.",
                                    fontSize = 12.sp,
                                    lineHeight = 17.sp,
                                    color = p.textSecondary
                                )
                                if (error != null) {
                                    Text(text = error, color = p.danger, fontSize = 11.5.sp)
                                }
                                Button(
                                    onClick = onEnterGuest,
                                    enabled = !busy,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = p.accent,
                                        contentColor = p.onAccent
                                    ),
                                    shape = RoundedCornerShape(13.dp),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(48.dp)
                                ) {
                                    if (busy) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(18.dp),
                                            strokeWidth = 2.dp,
                                            color = p.onAccent
                                        )
                                    } else {
                                        Text("Login as Guest", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                        Spacer(Modifier.width(6.dp))
                                        Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Mini 2x2 Bento Capability Strip matching LoginPage.tsx
            Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    BentoCard("Research", "Tracks", "Papers, benchmarks & notes", p.accent, Icons.Rounded.Science, Modifier.weight(1f))
                    BentoCard("Reader", "PDF & DOCX", "Built-in 5-theme viewer", p.success, Icons.Rounded.Description, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    BentoCard("Archive", "Library", "Nested folders & .md", p.warning, Icons.Rounded.FolderCopy, Modifier.weight(1f))
                    BentoCard("Storage", "Supabase", "Live RLS + Rust SQLite", p.danger, Icons.Rounded.Storage, Modifier.weight(1f))
                }
            }

            Text(
                text = "Project McLM v3.2 · Made with ♥ by Shounak Shelke",
                fontFamily = FontFamily.Monospace,
                fontSize = 10.5.sp,
                color = p.textTertiary,
                modifier = Modifier.padding(top = 4.dp, bottom = 10.dp)
            )
        }
    }
}

@Composable
private fun ProfileSelectCard(
    selected: Boolean,
    initials: String?,
    name: String,
    badge: String,
    isAdmin: Boolean,
    description: String,
    onClick: () -> Unit
) {
    val p = MclmColors.current
    val borderColor = if (selected) p.accent else p.border
    val bgColor = if (selected) p.accentSoft else p.base.copy(alpha = 0.55f)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(bgColor)
            .border(if (selected) 1.5.dp else 1.dp, borderColor, RoundedCornerShape(16.dp))
            .clickable { onClick() }
            .padding(13.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(if (isAdmin) p.accent else p.elevated)
                .border(1.dp, if (isAdmin) p.accent else p.border, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center
        ) {
            if (initials != null) {
                Text(
                    initials,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 14.sp,
                    color = p.onAccent
                )
            } else {
                Icon(Icons.Rounded.Person, null, tint = p.textSecondary, modifier = Modifier.size(20.dp))
            }
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(name, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = p.textPrimary)
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (isAdmin) p.accentSoft else p.elevated)
                        .border(1.dp, if (isAdmin) p.accent.copy(alpha = 0.45f) else p.border, RoundedCornerShape(999.dp))
                        .padding(horizontal = 8.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    if (isAdmin) {
                        Icon(Icons.Rounded.Shield, null, tint = p.accent, modifier = Modifier.size(10.dp))
                    }
                    Text(
                        badge,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (isAdmin) p.accent else p.textSecondary
                    )
                }
            }
            Text(description, fontSize = 11.5.sp, lineHeight = 16.sp, color = p.textSecondary)
        }
    }
}
