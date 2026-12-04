const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: '*/*',
}

const DEFAULT_TIMEOUT_MS = Number(process.env.REQUEST_TIMEOUT_MS) || 10000

/**
 * Fetches a URL and returns the response body as text.
 *
 * Throws on non-2xx responses so callers can treat a blocked or moved site as
 * a provider failure instead of parsing an error page.
 *
 * @param {string} url
 * @param {RequestInit & { timeout?: number }} [options]
 * @returns {Promise<string>}
 */
export async function fetchText(url, options = {}) {
  const { timeout = DEFAULT_TIMEOUT_MS, headers = {}, ...rest } = options
  const response = await fetch(url, {
    ...rest,
    headers: { ...DEFAULT_HEADERS, ...headers },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout),
  })

  if (!response.ok) {
    throw new Error(
      `${rest.method ?? 'GET'} ${url} failed with HTTP ${response.status}`,
    )
  }

  return response.text()
}

/**
 * Fetches a URL and parses the body as JSON.
 *
 * @param {string} url
 * @param {RequestInit & { timeout?: number }} [options]
 * @returns {Promise<any>}
 */
export async function fetchJson(url, options = {}) {
  const text = await fetchText(url, {
    ...options,
    headers: { Accept: 'application/json', ...options.headers },
  })
  return JSON.parse(text)
}
