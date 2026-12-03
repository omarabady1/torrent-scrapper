import { fetchJson } from '../util/http.js'

const BASE_URL = process.env.APIBAY_URL || 'https://apibay.org'

/** TPB category ids: 201/202/207/209 are movies, 205/208 are TV shows. */
const MOVIE_CATEGORIES = new Set([201, 202, 207, 209])
const TV_CATEGORIES = new Set([205, 208])

/**
 * The Pirate Bay through its public apibay.org JSON mirror.
 *
 * Results carry a category id, which lets us drop games, software and music
 * before they reach the stream list.
 */
export default {
  id: 'piratebay',
  label: 'TPB',
  types: ['movie', 'series'],

  /**
   * @param {import('./index.js').SearchContext} context
   * @returns {Promise<import('./index.js').Torrent[]>}
   */
  async search({ title, year, type, season, episode }) {
    const query =
      type === 'series' && season && episode
        ? `${title} S${pad(season)}E${pad(episode)}`
        : [title, year].filter(Boolean).join(' ')

    const rows = await fetchJson(`${BASE_URL}/q.php?q=${encodeURIComponent(query)}&cat=0`)
    if (!Array.isArray(rows)) return []

    const categories = type === 'series' ? TV_CATEGORIES : MOVIE_CATEGORIES

    const usable = rows.filter(
      (row) => row.id !== '0' && categories.has(Number(row.category)),
    )

    const yearMatched =
      year && type === 'movie'
        ? usable.filter((row) => row.name.includes(String(year)))
        : usable

    return (yearMatched.length ? yearMatched : usable).map((row) => ({
      title: row.name,
      infoHash: row.info_hash,
      seeders: Number(row.seeders) || 0,
      leechers: Number(row.leechers) || 0,
      size: Number(row.size) || undefined,
    }))
  },
}

function pad(value) {
  return String(value).padStart(2, '0')
}
