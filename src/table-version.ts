import { ONLINE_MULTIPLAYER_ENABLED } from "./app-variant";

export function isTableV2Enabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const requestedVersion = new URLSearchParams(window.location.search).get("table");
  if (requestedVersion === "v1") {
    return false;
  }
  if (requestedVersion === "v2") {
    return true;
  }

  if (!ONLINE_MULTIPLAYER_ENABLED) {
    return false;
  }

  return document.documentElement.dataset.appShellVariant !== "solo-4p-minimal";
}

function getCurrentTableUrl(): URL | null {
  if (typeof window === "undefined") {
    return null;
  }

  return new URL(window.location.href);
}

function formatTableUrl(url: URL | null, version: "v1" | "v2"): string {
  if (!url) {
    return version === "v2" ? "?table=v2" : "?table=v1";
  }

  if (version === "v2") {
    url.searchParams.set("table", "v2");
  } else {
    url.searchParams.set("table", "v1");
  }

  return `${url.pathname}${url.search}${url.hash}`;
}

export function getTableV2Href(): string {
  return formatTableUrl(getCurrentTableUrl(), "v2");
}

export function getTableV1Href(): string {
  return formatTableUrl(getCurrentTableUrl(), "v1");
}
