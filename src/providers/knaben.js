import { fetchJson } from '../util/http.js'

const API_URL = process.env.KNABEN_URL || 'https://api.knaben.org/v1'

/** Knaben category ids: 2000000 is TV, 3000000 movies, 6000000 anime. */
const CATEGORIES = {
  movie: [3000000],
  series: [2000000, 6000000],
}

/** Shorter names for the indexes Knaben mirrors. */
const TRACKER_LABELS = {
  'The Pirate Bay': 'TPB',
  'Nyaa.si': 'Nyaa',
}

/**
 * Knaben is a search API over cached listings from The Pirate Bay, 1337x,
 * YTS, Nyaa, EZTV and others. It answers from its own servers, so it still
 * works on cloud hosts whose IPs those sites block.
 */
export default {
  id: 'knaben',
  label: 'Knaben',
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

    const data = await fetchJson(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        search_type: '100%',
        search_field: 'title',
        // Punctuation such as "Rings: The" stops the exact-words match.
        query: query.replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
        categories: CATEGORIES[type],
        order_by: 'seeders',
        order_direction: 'desc',
        size: 100,
        hide_unsafe: true,
        hide_xxx: true,
      }),
      timeout: 12000,
    })

    return (data?.hits ?? []).flatMap((hit) => {
      const infoHash = String(hit.hash ?? '').trim()
      if (!/^[a-f0-9]{40}$/i.test(infoHash)) return []

      return [
        {
          title: String(hit.title ?? '').trim(),
          infoHash,
          seeders: Number(hit.seeders) || 0,
          leechers: Number(hit.peers) || 0,
          size: Number(hit.bytes) || undefined,
          provider: TRACKER_LABELS[hit.tracker] ?? hit.tracker ?? 'Knaben',
        },
      ]
    })
  },
}

function pad(value) {
  return String(value).padStart(2, '0')
}
