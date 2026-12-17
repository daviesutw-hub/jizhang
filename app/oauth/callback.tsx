import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { useRouter, useLocalSearchParams } from "@/lib/web-router";
import * as Api from "@/lib/_core/api";
import * as Auth from "@/lib/_core/auth";
import { usePalette } from "@/components/finance-ui";

type CallbackParams = { code?: string; state?: string; error?: string; user?: string };

export default function OAuthCallback() {
  const { replace } = useRouter();
  const params = useLocalSearchParams<CallbackParams>();
  const palette = usePalette();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const code = params.code ?? query.get("code") ?? undefined;
    const state = params.state ?? query.get("state") ?? undefined;
    const error = params.error ?? query.get("error");
    const user = params.user ?? query.get("user") ?? undefined;
    let cancelled = false;

    const finish = () => {
      if (cancelled) return;
      setFinished(true);
      window.setTimeout(() => replace("/"), 900);
    };

    const handle = async () => {
      try {
        if (error) throw new Error(error);
        if (!code || !state) throw new Error("Missing code or state parameter");
        const result = await Api.exchangeOAuthCode(code, state);
        if (result.user) {
          await Auth.setUserInfo({
            id: result.user.id,
            openId: result.user.openId,
            name: result.user.name ?? null,
            email: result.user.email ?? null,
            loginMethod: result.user.loginMethod ?? null,
            lastSignedIn: new Date(result.user.lastSignedIn || Date.now()),
          });
        }
        finish();
      } catch (reason) {
        if (!cancelled) setErrorMessage(reason instanceof Error ? reason.message : "Failed to complete authentication");
      }
    };

    void handle();
    return () => { cancelled = true; };
  }, [params.code, params.state, params.error, params.user, replace]);

  return (
    <View style={styles.safe}>
      <View style={styles.center}>
        {errorMessage ? (
          <>
            <Text style={[styles.title, { color: palette.rose }]}>登入未完成</Text>
            <Text style={[styles.message, { color: palette.inkSoft }]}>{errorMessage}</Text>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={palette.gold} />
            <Text style={[styles.message, { color: palette.inkSoft }]}>{finished ? "登入成功，正在返回有序記帳…" : "正在完成登入…"}</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#111B19" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14 },
  title: { fontSize: 20, lineHeight: 28, fontWeight: "800", textAlign: "center" },
  message: { fontSize: 14, lineHeight: 22, textAlign: "center" },
});
