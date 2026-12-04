import * as cheerio from 'cheerio'
import { fetchText } from '../util/http.js'
import { parseSize } from '../util/torrent.js'

const BASE_URL = process.env.NYAA_URL || 'https://nyaa.si'

/**
 * Nyaa's RSS feed includes the info hash, seeders, leechers and size, which
 * makes it a cheap source for anime series.
 */
export default {
  id: 'nyaa',
  label: 'Nyaa',
  types: ['series'],
  // Anime releases often use the romaji title, not the Cinemeta one.
  titleFilter: false,

  /**
   * @param {import('./index.js').SearchContext} context
   * @returns {Promise<import('./index.js').Torrent[]>}
   */
  async search({ title, season, episode }) {
    if (!season || !episode) return []

    const query = `${title} ${pad(episode)}`
    const rss = await fetchText(
      `${BASE_URL}/?page=rss&q=${encodeURIComponent(query)}&c=0_0&f=0`,
      { timeout: 12000 },
    )
    const $ = cheerio.load(rss, { xmlMode: true })

    return $('item')
      .toArray()
      .flatMap((item) => {
        const $item = $(item)
        const infoHash = $item.find('nyaa\\:infoHash').text().trim()
        const category = $item.find('nyaa\\:category').text()

        if (!infoHash || !/anime|live action/i.test(category)) return []

        return [
          {
            title: $item.find('title').text().trim(),
            infoHash,
            seeders: Number($item.find('nyaa\\:seeders').text()) || 0,
            leechers: Number($item.find('nyaa\\:leechers').text()) || 0,
            size: parseSize($item.find('nyaa\\:size').text()),
          },
        ]
      })
  },
}

function pad(value) {
  return String(value).padStart(2, '0')
}
