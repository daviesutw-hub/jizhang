const bundleId = "space.manus.accountly.t022162402104622";
const timestamp = bundleId.split(".").pop()?.replace(/^t/, "") ?? "";

export const OAUTH_PORTAL_URL = import.meta.env.VITE_OAUTH_PORTAL_URL ?? "";
export const OAUTH_SERVER_URL = import.meta.env.VITE_OAUTH_SERVER_URL ?? "";
export const APP_ID = import.meta.env.VITE_APP_ID ?? "";
export const OWNER_OPEN_ID = import.meta.env.VITE_OWNER_OPEN_ID ?? "";
export const OWNER_NAME = import.meta.env.VITE_OWNER_NAME ?? "";
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
export const SESSION_TOKEN_KEY = "app_session_token";
export const USER_INFO_KEY = "manus-runtime-user-info";

export function getApiBaseUrl(): string {
  return API_BASE_URL.replace(/\/$/, "");
}

const encodeState = (value: string) => globalThis.btoa(value);
export const getRedirectUri = () => `${getApiBaseUrl()}/api/oauth/callback`;

export const getLoginUrl = () => {
  if (!OAUTH_PORTAL_URL || !APP_ID) throw new Error("Manus login configuration is unavailable");
  const redirectUri = getRedirectUri();
  const url = new URL(`${OAUTH_PORTAL_URL}/app-auth`);
  url.searchParams.set("appId", APP_ID);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", encodeState(redirectUri));
  url.searchParams.set("type", "signIn");
  return url.toString();
};

export async function startOAuthLogin(): Promise<string | null> {
  window.location.assign(getLoginUrl());
  return null;
}
