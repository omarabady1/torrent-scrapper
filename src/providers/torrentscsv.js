import { fetchJson } from '../util/http.js'

const BASE_URL =
  process.env.TORRENTS_CSV_URL || 'https://torrents-csv.com'

/**
 * Torrents.csv is a plain HTTP API with no CDN challenge, so it keeps working
 * from cloud hosts where several HTML indexes are blocked.
 */
export default {
  id: 'torrentscsv',
  label: 'Torrents.csv',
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

    const data = await fetchJson(
      `${BASE_URL}/service/search?q=${encodeURIComponent(query)}&size=50`,
      { timeout: 12000 },
    )

    return (data.torrents ?? []).flatMap((torrent) => {
      const infoHash = String(torrent.infohash ?? '').trim()
      if (!/^[a-f0-9]{40}$/i.test(infoHash)) return []

      return [
        {
          title: String(torrent.name ?? '').trim(),
          infoHash,
          seeders: Number(torrent.seeders) || 0,
          leechers: Number(torrent.leechers) || 0,
          size: Number(torrent.size_bytes) || undefined,
        },
      ]
    })
  },
}

function pad(value) {
  return String(value).padStart(2, '0')
}
