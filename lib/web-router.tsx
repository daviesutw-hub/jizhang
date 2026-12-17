import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type RouteTarget = string | { pathname: string; params?: Record<string, string | number | undefined> };
type LocationState = { pathname: string; params: Record<string, string> };
type RouterContextValue = LocationState & {
  push: (target: RouteTarget) => void;
  replace: (target: RouteTarget) => void;
  setParams: (params: Record<string, string | number | undefined>) => void;
};

const RouterContext = createContext<RouterContextValue | null>(null);

function readLocation(): LocationState {
  const url = new URL(window.location.href);
  return {
    pathname: url.pathname === "/(tabs)" ? "/" : url.pathname,
    params: Object.fromEntries(url.searchParams.entries()),
  };
}

function targetUrl(target: RouteTarget): URL {
  const value = typeof target === "string" ? target : target.pathname;
  const normalized = value === "/(tabs)" || value === "(tabs)" ? "/" : value;
  const url = new URL(normalized, window.location.origin);
  if (typeof target !== "string") {
    Object.entries(target.params ?? {}).forEach(([key, value]) => {
      if (value == null || value === "") url.searchParams.delete(key);
      else url.searchParams.set(key, String(value));
    });
  }
  return url;
}

export function WebRouter({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(readLocation);
  useEffect(() => {
    const update = () => setLocation(readLocation());
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const value = useMemo<RouterContextValue>(() => {
    const navigate = (target: RouteTarget, replace: boolean) => {
      const url = targetUrl(target);
      window.history[replace ? "replaceState" : "pushState"]({}, "", `${url.pathname}${url.search}${url.hash}`);
      setLocation(readLocation());
    };
    return {
      ...location,
      push: (target) => navigate(target, false),
      replace: (target) => navigate(target, true),
      setParams: (params) => {
        const url = new URL(window.location.href);
        Object.entries(params).forEach(([key, value]) => {
          if (value == null || value === "") url.searchParams.delete(key);
          else url.searchParams.set(key, String(value));
        });
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        setLocation(readLocation());
      },
    };
  }, [location]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const context = useContext(RouterContext);
  if (!context) throw new Error("useRouter 必須在 WebRouter 中使用");
  return useMemo(() => ({ push: context.push, replace: context.replace, setParams: context.setParams }), [context.push, context.replace, context.setParams]);
}

export function useRouterLocation() {
  const context = useContext(RouterContext);
  if (!context) throw new Error("useRouterLocation 必須在 WebRouter 中使用");
  return { pathname: context.pathname, params: context.params };
}

export function useLocalSearchParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>() {
  const context = useContext(RouterContext);
  if (!context) throw new Error("useLocalSearchParams 必須在 WebRouter 中使用");
  return context.params as T;
}
