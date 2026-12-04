import { fetchJson } from '../util/http.js'

const BASE_URL = process.env.EZTV_URL || 'https://eztvx.to'
const PAGE_SIZE = 100
const MAX_PAGES = 4

/**
 * EZTV indexes TV episodes and supports lookups by IMDB id, which matches the
 * ids Stremio hands us directly.
 */
export default {
  id: 'eztv',
  label: 'EZTV',
  types: ['series'],
  // Looked up by IMDB id, so every result is the requested show.
  titleFilter: false,

  /**
   * @param {import('./index.js').SearchContext} context
   * @returns {Promise<import('./index.js').Torrent[]>}
   */
  async search({ imdbId, season, episode }) {
    if (!season || !episode) return []

    // This API expects the numeric part of the IMDB id ("0944947"), not "tt0944947".
    const numericId = imdbId.replace(/^tt/i, '')
    const firstPage = await fetchPage(numericId, 1)

    const totalPages = Math.min(
      MAX_PAGES,
      Math.ceil((firstPage.torrents_count ?? 0) / PAGE_SIZE),
    )
    const pages = [firstPage]

    if (totalPages > 1) {
      const rest = await Promise.allSettled(
        Array.from({ length: totalPages - 1 }, (_, index) =>
          fetchPage(numericId, index + 2),
        ),
      )
      for (const result of rest) {
        if (result.status === 'fulfilled') pages.push(result.value)
      }
    }

    return pages
      .flatMap((page) => page.torrents ?? [])
      .filter(
        (row) =>
          Number(row.season) === Number(season) &&
          Number(row.episode) === Number(episode),
      )
      .map((row) => ({
        title: row.title || row.filename,
        infoHash: row.hash,
        seeders: Number(row.seeds) || 0,
        leechers: Number(row.peers) || 0,
        size: Number(row.size_bytes) || undefined,
      }))
  },
}

function fetchPage(numericId, page) {
  return fetchJson(
    `${BASE_URL}/api/get-torrents` +
      `?imdb_id=${encodeURIComponent(numericId)}&limit=${PAGE_SIZE}&page=${page}`,
  )
}
