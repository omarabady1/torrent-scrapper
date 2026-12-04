import { fetchJson } from '../util/http.js'

/**
 * YTS rotates domains; try the configured one first, then known mirrors.
 * The API announced movies-api.accel.li as its new home in 2026.
 */
const MIRRORS = [
  ...new Set(
    [
      process.env.YTS_URL,
      'https://movies-api.accel.li',
      'https://yts.pw',
      'https://yts.lt',
      'https://yts.mx',
    ].filter(Boolean),
  ),
]

/**
 * YTS exposes a clean JSON API that searches by IMDB id and already returns
 * info hashes, which makes it the most reliable provider for movies.
 */
export default {
  id: 'yts',
  label: 'YTS',
  types: ['movie'],
  // Looked up by IMDB id, so every result is the requested movie.
  titleFilter: false,

  /**
   * @param {import('./index.js').SearchContext} context
   * @returns {Promise<import('./index.js').Torrent[]>}
   */
  async search({ imdbId }) {
    const data = await fetchFirstWorkingMirror(imdbId)
    const movies = (data?.data?.movies ?? []).filter(
      (movie) => movie.imdb_code === imdbId,
    )

    return movies.flatMap((movie) =>
      (movie.torrents ?? []).map((torrent) => ({
        title: describeTorrent(movie, torrent),
        infoHash: torrent.hash,
        seeders: torrent.seeds ?? 0,
        leechers: torrent.peers ?? 0,
        size: torrent.size_bytes ?? undefined,
        group: 'YTS',
      })),
    )
  },
}

/**
 * YTS lists the technical details as fields instead of a release name, so
 * build one the release parser understands.
 *
 * @param {any} movie
 * @param {any} torrent
 * @returns {string}
 */
function describeTorrent(movie, torrent) {
  return [
    movie.title_long,
    torrent.quality,
    torrent.type === 'web' ? 'WEBRip' : torrent.type,
    torrent.video_codec,
    Number(torrent.bit_depth) === 10 ? '10bit' : undefined,
    'AAC',
    torrent.audio_channels,
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * @param {string} imdbId
 * @returns {Promise<any>}
 */
async function fetchFirstWorkingMirror(imdbId) {
  let lastError
  for (const baseUrl of MIRRORS) {
    try {
      return await fetchJson(
        `${baseUrl}/api/v2/list_movies.json` +
          `?query_term=${encodeURIComponent(imdbId)}&limit=5`,
        { timeout: 6000 },
      )
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}
