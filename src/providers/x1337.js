import * as cheerio from 'cheerio'
import { fetchText } from '../util/http.js'
import { extractInfoHash, parseSize } from '../util/torrent.js'

const BASE_URL = process.env.X1337_URL || 'https://1337x.to'
const MAX_DETAIL_PAGES = 6

/**
 * 1337x only exposes info hashes on the torrent detail page, so this provider
 * reads the search table and then resolves magnets for the best few results.
 * Detail fetches are capped to keep the addon responsive.
 */
export default {
  id: 'x1337',
  label: '1337x',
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

    const html = await fetchText(
      `${BASE_URL}/search/${encodeURIComponent(query)}/1/`,
      { timeout: 12000 },
    )
    const $ = cheerio.load(html)

    const candidates = $('table.table-list tbody tr')
      .toArray()
      .map((row) => {
        const link = $(row).find('td.name a[href^="/torrent/"]').last()
        return {
          name: link.text().trim(),
          href: link.attr('href'),
          seeders: toNumber($(row).find('td.seeds').text()),
          leechers: toNumber($(row).find('td.leeches').text()),
          size: parseSize($(row).find('td.size').text()),
        }
      })
      .filter((candidate) => candidate.href && candidate.name)
      .filter(
        (candidate) =>
          !year || type === 'series' || candidate.name.includes(String(year)),
      )
      .sort((a, b) => b.seeders - a.seeders)
      .slice(0, MAX_DETAIL_PAGES)

    const resolved = await Promise.allSettled(
      candidates.map((candidate) => resolveMagnet(candidate)),
    )

    return resolved
      .filter((result) => result.status === 'fulfilled' && result.value)
      .map((result) => result.value)
  },
}

/**
 * @param {{ name: string, href: string, seeders: number, leechers: number, size?: number }} candidate
 * @returns {Promise<import('./index.js').Torrent | null>}
 */
async function resolveMagnet(candidate) {
  const html = await fetchText(`${BASE_URL}${candidate.href}`, { timeout: 12000 })
  const $ = cheerio.load(html)
  const magnet = $('a[href^="magnet:"]').first().attr('href')
  const infoHash = extractInfoHash(magnet)
  if (!infoHash) return null

  return {
    title: candidate.name,
    infoHash,
    seeders: candidate.seeders,
    leechers: candidate.leechers,
    size: candidate.size,
  }
}

function toNumber(text) {
  return Number(String(text).replace(/[^\d]/g, '')) || 0
}

function pad(value) {
  return String(value).padStart(2, '0')
}
