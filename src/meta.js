import { createCache } from './util/cache.js'
import { fetchJson } from './util/http.js'

const BASE_URL = process.env.CINEMETA_URL || 'https://v3-cinemeta.strem.io'
const cache = createCache({ ttlMs: 24 * 60 * 60 * 1000, max: 1000 })

/**
 * Resolves an IMDB id to the title and year used to query torrent indexes.
 *
 * Negative results are cached too, so an unknown id does not hit Cinemeta on
 * every playback attempt.
 *
 * @param {'movie' | 'series'} type
 * @param {string} imdbId
 * @returns {Promise<{ name: string, year?: number } | null>}
 */
export async function resolveMeta(type, imdbId) {
  const key = `${type}:${imdbId}`
  const cached = cache.get(key)
  if (cached !== undefined) return cached

  try {
    const data = await fetchJson(
      `${BASE_URL}/meta/${type}/${encodeURIComponent(imdbId)}.json`,
    )
    const meta = data?.meta
    const result = meta?.name
      ? { name: meta.name, year: parseYear(meta.year ?? meta.releaseInfo) }
      : null

    cache.set(key, result)
    return result
  } catch (error) {
    console.warn(`Cinemeta lookup failed for ${type} ${imdbId}: ${error.message}`)
    return null
  }
}

/**
 * @param {unknown} value
 * @returns {number | undefined}
 */
function parseYear(value) {
  const match = /(\d{4})/.exec(String(value ?? ''))
  return match ? Number(match[1]) : undefined
}
