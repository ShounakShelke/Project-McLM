use crate::models::UserProfile;
use crate::CoreError;
use chrono::Utc;
use reqwest::Client;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthSession {
    pub access_token: String,
    pub refresh_token: String,
    pub expires_at: i64,
    pub user: UserProfile,
}

#[derive(Debug, Deserialize)]
struct GoTrueTokenResponse {
    access_token: String,
    refresh_token: String,
    expires_in: Option<i64>,
    user: GoTrueUser,
}

#[derive(Debug, Deserialize)]
struct GoTrueUser {
    id: String,
    email: Option<String>,
    user_metadata: Option<serde_json::Value>,
    app_metadata: Option<serde_json::Value>,
}

pub fn guest_profile() -> UserProfile {
    UserProfile {
        id: "guest".to_string(),
        email: "".to_string(),
        display_name: "Guest".to_string(),
        role: "guest".to_string(),
        is_admin: false,
        avatar_url: None,
        theme: "dark".to_string(),
        reading_mode: false,
        updated_at: Utc::now().to_rfc3339(),
    }
}

pub struct AuthClient {
    http: Client,
    supabase_url: String,
    anon_key: String,
}

impl AuthClient {
    pub fn new(supabase_url: String, anon_key: String) -> Self {
        Self {
            http: Client::builder()
                .timeout(std::time::Duration::from_secs(20))
                .build()
                .unwrap_or_else(|_| Client::new()),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
        }
    }

    /// Strict 2-profile auth matching web/src/components/LoginPage.tsx:
    /// Shounak Shelke (Admin) must have `app_metadata.role == "admin"`.
    pub async fn sign_in_password(&self, email: &str, password: &str) -> Result<AuthSession, CoreError> {
        let url = format!("{}/auth/v1/token?grant_type=password", self.supabase_url);
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .json(&serde_json::json!({ "email": email.trim(), "password": password }))
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            let msg = serde_json::from_str::<serde_json::Value>(&text)
                .ok()
                .and_then(|v| {
                    v.get("error_description")
                        .or_else(|| v.get("msg"))
                        .or_else(|| v.get("message"))
                        .and_then(|s| s.as_str())
                        .map(ToString::to_string)
                })
                .unwrap_or_else(|| if text.is_empty() { "Invalid credentials".into() } else { text });
            return Err(CoreError::Auth(msg));
        }
        let parsed: GoTrueTokenResponse = resp.json().await?;
        let is_admin = Self::extract_is_admin(&parsed.user);
        if !is_admin {
            let _ = self.sign_out(&parsed.access_token).await;
            return Err(CoreError::Auth(
                "Signed in, but this user does not have app_metadata.role = \"admin\". Grant admin role in Supabase first."
                    .into(),
            ));
        }
        Ok(Self::map_session(parsed))
    }

    pub async fn refresh_session(&self, refresh_token: &str) -> Result<AuthSession, CoreError> {
        let url = format!("{}/auth/v1/token?grant_type=refresh_token", self.supabase_url);
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .json(&serde_json::json!({ "refresh_token": refresh_token }))
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Auth(format!("Token refresh failed: {text}")));
        }
        let parsed: GoTrueTokenResponse = resp.json().await?;
        if !Self::extract_is_admin(&parsed.user) {
            let _ = self.sign_out(&parsed.access_token).await;
            return Err(CoreError::Auth(
                "Cached session no longer has admin role.".into(),
            ));
        }
        Ok(Self::map_session(parsed))
    }

    pub async fn sign_out(&self, access_token: &str) -> Result<(), CoreError> {
        let url = format!("{}/auth/v1/logout", self.supabase_url);
        let _ = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .bearer_auth(access_token)
            .send()
            .await;
        Ok(())
    }

    fn extract_is_admin(user: &GoTrueUser) -> bool {
        user.app_metadata
            .as_ref()
            .and_then(|m| m.get("role"))
            .and_then(|v| v.as_str())
            .map(|r| r == "admin")
            .unwrap_or(false)
    }

    fn map_session(r: GoTrueTokenResponse) -> AuthSession {
        let email = r.user.email.unwrap_or_default();
        let display_name = r
            .user
            .user_metadata
            .as_ref()
            .and_then(|m| m.get("display_name"))
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
            .map(ToString::to_string)
            .unwrap_or_else(|| "Shounak Shelke".to_string());

        let now = Utc::now().timestamp();
        let expires_at = now + r.expires_in.unwrap_or(3600);
        AuthSession {
            access_token: r.access_token,
            refresh_token: r.refresh_token,
            expires_at,
            user: UserProfile {
                id: r.user.id,
                email,
                display_name,
                role: "shounak".to_string(),
                is_admin: true,
                avatar_url: None,
                theme: "dark".to_string(),
                reading_mode: false,
                updated_at: Utc::now().to_rfc3339(),
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_admin_gotrue_token_response() {
        let raw = serde_json::json!({
            "access_token": "jwt-123",
            "refresh_token": "ref-456",
            "expires_in": 3600,
            "user": {
                "id": "u-1",
                "email": "shounak@example.com",
                "app_metadata": { "role": "admin" },
                "user_metadata": { "display_name": "Shounak Shelke" }
            }
        });
        let parsed: GoTrueTokenResponse = serde_json::from_value(raw).unwrap();
        assert!(AuthClient::extract_is_admin(&parsed.user));
        let session = AuthClient::map_session(parsed);
        assert_eq!(session.user.role, "shounak");
        assert!(session.user.is_admin);
        assert_eq!(session.user.display_name, "Shounak Shelke");
    }

    #[test]
    fn rejects_non_admin_user() {
        let raw = serde_json::json!({
            "access_token": "jwt-123",
            "refresh_token": "ref-456",
            "user": {
                "id": "u-2",
                "email": "other@example.com",
                "app_metadata": { "role": "user" }
            }
        });
        let parsed: GoTrueTokenResponse = serde_json::from_value(raw).unwrap();
        assert!(!AuthClient::extract_is_admin(&parsed.user));
    }
}
