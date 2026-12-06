import crypto from 'node:crypto';
import { decryptCredential, encryptCredential } from './crypto.ts';

const SNAPCHAT_AUTHORIZE_URL = 'https://accounts.snapchat.com/login/oauth2/authorize';
const SNAPCHAT_TOKEN_URL = 'https://accounts.snapchat.com/login/oauth2/access_token';
const SNAPCHAT_ORGS_URL = 'https://adsapi.snapchat.com/v1/me/organizations';
const SNAPCHAT_DEFAULT_SCOPE = 'snapchat-marketing-api';
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface PendingOAuthState {
  expiresAt: number;
  redirectUri: string;
}

interface StoredSnapchatSession {
  accessTokenEnc: string;
  refreshTokenEnc: string | null;
  expiresAt: string | null;
  connectedAt: string;
  scope: string;
  organizationName: string | null;
  organizationId: string | null;
}

const pendingStates = new Map<string, PendingOAuthState>();
let activeSession: StoredSnapchatSession | null = null;

function pruneExpiredStates() {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) {
      pendingStates.delete(key);
    }
  }
}

export function getSnapchatRedirectUri(fallbackAppUrl?: string): string {
  const envUrl =
    process.env.APP_URL && process.env.APP_URL.trim() && process.env.APP_URL.trim() !== 'MY_APP_URL'
      ? process.env.APP_URL.trim()
      : fallbackAppUrl?.trim() || 'http://localhost:3000';
  return `${envUrl.replace(/\/+$/, '')}/api/oauth/snapchat/callback`;
}

export function buildSnapchatAuthUrl(fallbackAppUrl?: string): {
  ok: boolean;
  url?: string;
  redirectUri: string;
  error?: string;
} {
  const redirectUri = getSnapchatRedirectUri(fallbackAppUrl);
  const clientId = process.env.SNAPCHAT_CLIENT_ID?.trim();

  if (!clientId) {
    return {
      ok: false,
      redirectUri,
      error:
        'SNAPCHAT_CLIENT_ID is not configured on the server. Add SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET in Settings > Secrets first.',
    };
  }

  pruneExpiredStates();
  const state = crypto.randomBytes(24).toString('hex');
  pendingStates.set(state, {
    expiresAt: Date.now() + STATE_TTL_MS,
    redirectUri,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SNAPCHAT_DEFAULT_SCOPE,
    state,
  });

  return {
    ok: true,
    url: `${SNAPCHAT_AUTHORIZE_URL}?${params.toString()}`,
    redirectUri,
  };
}

export async function exchangeSnapchatCode(params: {
  code?: string;
  state?: string;
}): Promise<{
  ok: boolean;
  organizationName?: string | null;
  error?: string;
}> {
  pruneExpiredStates();
  const code = params.code?.trim();
  const state = params.state?.trim();

  if (!code || !state) {
    return { ok: false, error: 'Missing required authorization code or state parameter.' };
  }

  const stateEntry = pendingStates.get(state);
  if (!stateEntry || stateEntry.expiresAt <= Date.now()) {
    pendingStates.delete(state);
    return { ok: false, error: 'Invalid or expired OAuth state. Please start the Snapchat connection again.' };
  }
  // Single-use state token
  pendingStates.delete(state);

  const clientId = process.env.SNAPCHAT_CLIENT_ID?.trim();
  const clientSecret = process.env.SNAPCHAT_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      error: 'Server is missing SNAPCHAT_CLIENT_ID or SNAPCHAT_CLIENT_SECRET in environment secrets.',
    };
  }

  const formBody = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: stateEntry.redirectUri,
  });

  const tokenRes = await fetch(SNAPCHAT_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: formBody.toString(),
  });

  if (!tokenRes.ok) {
    return {
      ok: false,
      error: `Snapchat token exchange failed (HTTP ${tokenRes.status}). Verify your Client ID, Client Secret, and Redirect URI match Snap Business Manager exactly.`,
    };
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };

  if (!tokenData.access_token) {
    return { ok: false, error: 'Snapchat did not return an access token.' };
  }

  let organizationName: string | null = null;
  let organizationId: string | null = null;

  try {
    const orgRes = await fetch(SNAPCHAT_ORGS_URL, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/json',
      },
    });
    if (orgRes.ok) {
      const orgJson = (await orgRes.json()) as {
        organizations?: Array<{ organization?: { id?: string; name?: string } }>;
      };
      const firstOrg = orgJson.organizations?.[0]?.organization;
      if (firstOrg?.name) organizationName = String(firstOrg.name);
      if (firstOrg?.id) organizationId = String(firstOrg.id);
    }
  } catch {
    // Non-fatal: token exchange succeeded even if organization lookup failed
  }

  activeSession = {
    accessTokenEnc: encryptCredential(tokenData.access_token),
    refreshTokenEnc: tokenData.refresh_token ? encryptCredential(tokenData.refresh_token) : null,
    expiresAt:
      typeof tokenData.expires_in === 'number'
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null,
    connectedAt: new Date().toISOString(),
    scope: tokenData.scope || SNAPCHAT_DEFAULT_SCOPE,
    organizationName,
    organizationId,
  };

  return {
    ok: true,
    organizationName,
  };
}

export function getSnapchatOAuthConnection(): {
  connected: boolean;
  connectedAt: string | null;
  expiresAt: string | null;
  scope: string | null;
  organizationName: string | null;
  organizationId: string | null;
} {
  if (!activeSession) {
    return {
      connected: false,
      connectedAt: null,
      expiresAt: null,
      scope: null,
      organizationName: null,
      organizationId: null,
    };
  }

  return {
    connected: true,
    connectedAt: activeSession.connectedAt,
    expiresAt: activeSession.expiresAt,
    scope: activeSession.scope,
    organizationName: activeSession.organizationName,
    organizationId: activeSession.organizationId,
  };
}

export function getSnapchatAccessTokenServerOnly(): string | null {
  if (activeSession) {
    try {
      return decryptCredential(activeSession.accessTokenEnc);
    } catch {
      return null;
    }
  }
  return process.env.SNAPCHAT_ACCESS_TOKEN?.trim() || null;
}

export function disconnectSnapchatOAuth(): void {
  activeSession = null;
}
