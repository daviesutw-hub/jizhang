import { SESSION_TOKEN_KEY, USER_INFO_KEY } from "@/constants/oauth";

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

// The website authenticates with same-origin HTTP-only cookies; it never stores session tokens in localStorage.
export async function getSessionToken(): Promise<string | null> { return null; }
export async function setSessionToken(_token: string): Promise<void> { /* Cookie is managed by the API. */ }
export async function removeSessionToken(): Promise<void> { /* Cookie is cleared by the API. */ }

export async function getUserInfo(): Promise<User | null> {
  try {
    const value = window.localStorage.getItem(USER_INFO_KEY);
    return value ? JSON.parse(value) as User : null;
  } catch {
    return null;
  }
}

export async function setUserInfo(user: User): Promise<void> {
  try { window.localStorage.setItem(USER_INFO_KEY, JSON.stringify(user)); } catch { /* Storage can be unavailable in private browsing. */ }
}

export async function clearUserInfo(): Promise<void> {
  try { window.localStorage.removeItem(USER_INFO_KEY); } catch { /* Storage can be unavailable in private browsing. */ }
}
