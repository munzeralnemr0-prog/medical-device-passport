/** Picks the app origin used in auth redirect URLs. Prefers the browser origin when it matches the request. */
export function resolveAppOrigin(clientOrigin: string | undefined, requestUrl: string): string {
  const requestOrigin = new URL(requestUrl).origin;
  if (!clientOrigin) return requestOrigin;
  try {
    const parsed = new URL(clientOrigin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return requestOrigin;
    if (parsed.username || parsed.password) return requestOrigin;
    if (parsed.origin === requestOrigin) return parsed.origin;
  } catch {
    // Fall through to the request origin.
  }
  return requestOrigin;
}
