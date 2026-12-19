import "server-only";
import { env } from "@/lib/env";
import { API_VERSION } from "./client";

/**
 * Login: Instagram Business Login, or Meta's Unified login.
 *
 * This is the app's *only* authentication mechanism — there is no separate
 * password.
 *
 * Instagram Login (apps created before late October 2026), three steps:
 *   1. authorize  → short-lived code
 *   2. exchange   → short-lived token (1 hour)
 *   3. upgrade    → long-lived token (60 days), refreshed by daily cron
 *
 * Unified login (every app created since, set by META_LOGIN_CONFIG_ID) is
 * Facebook Login for Business driven by a login configuration. The exchange
 * returns a system-user token that never expires, so there is no upgrade or
 * refresh.
 */

/**
 * System-user tokens never expire. A far-future expiry keeps the refresh
 * cron from ever picking them up.
 */
const UNIFIED_TOKEN_TTL_SECONDS = 100 * 365 * 24 * 60 * 60;

export const SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
] as const;

export function authorizeUrl(state: string): string {
  if (env.isUnifiedLogin) {
    // The configuration carries the permissions and the token type, so
    // config_id replaces scope. Same parameters as the Login URL Meta's
    // dashboard generates for a configuration.
    const params = new URLSearchParams({
      client_id: env.instagramAppId,
      redirect_uri: env.redirectUri,
      config_id: env.loginConfigId,
      response_type: "code",
      override_default_response_type: "true",
      state,
    });
    return `https://www.facebook.com/${API_VERSION}/dialog/oauth?${params}`;
  }

  const params = new URLSearchParams({
    client_id: env.instagramAppId,
    redirect_uri: env.redirectUri,
    response_type: "code",
    scope: SCOPES.join(","),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${params}`;
}

interface ShortLivedToken {
  access_token: string;
  user_id: string;
  permissions?: string;
}

export async function exchangeCode(code: string): Promise<ShortLivedToken> {
  if (env.isUnifiedLogin) return exchangeUnifiedCode(code);

  const body = new URLSearchParams({
    client_id: env.instagramAppId,
    client_secret: env.instagramAppSecret,
    grant_type: "authorization_code",
    redirect_uri: env.redirectUri,
    // Instagram appends "#_" to the code on redirect; it is not part of the code.
    code: code.replace(/#_$/, ""),
  });

  const res = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Code exchange failed: ${JSON.stringify(json)}`);
  }
  return { ...json, user_id: String(json.user_id) };
}

/**
 * Facebook Login for Business: a GET with query parameters, answered with a
 * system-user token. It carries no user id; the account comes from
 * `getMe()` afterwards.
 */
async function exchangeUnifiedCode(code: string): Promise<ShortLivedToken> {
  const params = new URLSearchParams({
    client_id: env.instagramAppId,
    client_secret: env.instagramAppSecret,
    redirect_uri: env.redirectUri,
    code: code.replace(/#_$/, ""),
  });

  const res = await fetch(
    `https://graph.facebook.com/${API_VERSION}/oauth/access_token?${params}`,
    { cache: "no-store" },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`Code exchange failed: ${JSON.stringify(json?.error ?? json)}`);
  }
  return { access_token: json.access_token, user_id: "" };
}

interface LongLivedToken {
  access_token: string;
  /** Seconds until expiry, normally 5,184,000 (60 days). */
  expires_in: number;
}

export async function exchangeForLongLivedToken(
  shortLivedToken: string,
): Promise<LongLivedToken> {
  // A Unified login token is already permanent.
  if (env.isUnifiedLogin) {
    return { access_token: shortLivedToken, expires_in: UNIFIED_TOKEN_TTL_SECONDS };
  }

  const params = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: env.instagramAppSecret,
    access_token: shortLivedToken,
  });

  const res = await fetch(`https://graph.instagram.com/access_token?${params}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Long-lived token exchange failed: ${JSON.stringify(json)}`);
  }
  return json;
}

/**
 * Extends a long-lived token by another 60 days. The token must be at least
 * 24 hours old and not yet expired. If this stops running, every automation
 * silently dies when the token lapses.
 */
export async function refreshLongLivedToken(token: string): Promise<LongLivedToken> {
  const params = new URLSearchParams({
    grant_type: "ig_refresh_token",
    access_token: token,
  });

  const res = await fetch(`https://graph.instagram.com/refresh_access_token?${params}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Token refresh failed: ${JSON.stringify(json)}`);
  }
  return json;
}
