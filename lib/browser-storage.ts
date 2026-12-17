/**
 * AsyncStorage's Web backend stores values directly in localStorage under the exact
 * supplied key. This adapter deliberately keeps that same contract and does not
 * clear, prefix, rename, or migrate existing account-book keys.
 */
export const browserStorage = {
  async getItem(key: string): Promise<string | null> {
    return window.localStorage.getItem(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    window.localStorage.setItem(key, value);
  },
  async removeItem(key: string): Promise<void> {
    window.localStorage.removeItem(key);
  },
};
