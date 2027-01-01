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
}

pub struct AuthClient {
    http: Client,
    supabase_url: String,
    anon_key: String,
}

impl AuthClient {
    pub fn new(supabase_url: String, anon_key: String) -> Self {
        Self {
            http: Client::new(),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
        }
    }

    pub async fn sign_in_password(&self, email: &str, password: &str) -> Result<AuthSession, CoreError> {
        let url = format!("{}/auth/v1/token?grant_type=password", self.supabase_url);
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .json(&serde_json::json!({ "email": email, "password": password }))
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Auth(format!("Sign-in failed: {text}")));
        }
        let parsed: GoTrueTokenResponse = resp.json().await?;
        Ok(Self::map_session(parsed))
    }

    pub async fn sign_up_password(
        &self,
        email: &str,
        password: &str,
        display_name: &str,
    ) -> Result<AuthSession, CoreError> {
        let url = format!("{}/auth/v1/signup", self.supabase_url);
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .json(&serde_json::json!({
                "email": email,
                "password": password,
                "data": { "display_name": display_name }
            }))
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Auth(format!("Sign-up failed: {text}")));
        }
        let parsed: GoTrueTokenResponse = resp.json().await?;
        Ok(Self::map_session(parsed))
    }

    pub async fn send_magic_link(&self, email: &str, redirect_to: &str) -> Result<(), CoreError> {
        let url = format!("{}/auth/v1/otp", self.supabase_url);
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .json(&serde_json::json!({
                "email": email,
                "create_user": true,
                "options": { "email_redirect_to": redirect_to }
            }))
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Auth(format!("Magic link failed: {text}")));
        }
        Ok(())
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

    fn map_session(r: GoTrueTokenResponse) -> AuthSession {
        let email = r.user.email.unwrap_or_default();
        let display_name = r
            .user
            .user_metadata
            .as_ref()
            .and_then(|m| m.get("display_name"))
            .and_then(|v| v.as_str())
            .map(ToString::to_string)
            .unwrap_or_else(|| email.split('@').next().unwrap_or("Researcher").to_string());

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
                avatar_url: None,
                theme: "amoled".to_string(),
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
    fn maps_gotrue_token_response() {
        let raw = serde_json::json!({
            "access_token": "jwt-123",
            "refresh_token": "ref-456",
            "expires_in": 3600,
            "user": {
                "id": "u-1",
                "email": "shounak@example.com",
                "user_metadata": { "display_name": "Shounak" }
            }
        });
        let parsed: GoTrueTokenResponse = serde_json::from_value(raw).unwrap();
        let session = AuthClient::map_session(parsed);
        assert_eq!(session.user.display_name, "Shounak");
        assert_eq!(session.access_token, "jwt-123");
        assert!(session.expires_at > Utc::now().timestamp());
    }
}
