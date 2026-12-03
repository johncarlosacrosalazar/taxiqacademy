/** Respect the authentication library's stricter per-endpoint throttle in local tests. */
export async function authFetch(url: string, options: RequestInit) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, options);
    if (response.status !== 429 || attempt >= 2) return response;
    const seconds = Math.max(1, Math.min(15, Number(response.headers.get("retry-after")) || 11));
    await response.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, seconds * 1000 + 100));
  }
}
