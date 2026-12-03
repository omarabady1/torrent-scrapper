import { fetchJson } from '../util/http.js'

/** YTS rotates domains; try the configured one first, then known mirrors. */
const MIRRORS = [
  ...new Set([
    process.env.YTS_URL || 'https://yts.mx',
    'https://yts.lt',
    'https://yts.am',
    'https://yts.rs',
    'https://yts.bz',
  ]),
]

/**
 * YTS exposes a clean JSON API and already returns info hashes, which makes it
 * the most reliable provider for movies.
 */
export default {
  id: 'yts',
  label: 'YTS',
  types: ['movie'],

  /**
   * @param {{ title: string, year?: number }} context
   * @returns {Promise<import('./index.js').Torrent[]>}
   */
  async search({ title, year }) {
    const data = await fetchFirstWorkingMirror(title)
    const movies = data?.data?.movies ?? []

    return movies
      .filter((movie) => !year || !movie.year || Math.abs(movie.year - year) <= 1)
      .flatMap((movie) =>
        (movie.torrents ?? []).map((torrent) => ({
          title: `${movie.title_long} [${torrent.quality} ${torrent.type}]`,
          infoHash: torrent.hash,
          seeders: torrent.seeds ?? 0,
          leechers: torrent.peers ?? 0,
          size: torrent.size_bytes ?? undefined,
        })),
      )
  },
}

/**
 * @param {string} title
 * @returns {Promise<any>}
 */
async function fetchFirstWorkingMirror(title) {
  let lastError
  for (const baseUrl of MIRRORS) {
    try {
      return await fetchJson(
        `${baseUrl}/api/v2/list_movies.json` +
          `?query_term=${encodeURIComponent(title)}&limit=20&sort_by=seeds`,
        { timeout: 6000 },
      )
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}
