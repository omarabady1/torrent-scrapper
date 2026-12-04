import * as cheerio from 'cheerio'
import { fetchText } from '../util/http.js'
import { extractInfoHash, parseSize } from '../util/torrent.js'

const BASE_URL = process.env.KICKASS_URL || 'https://kickasstorrents.to'
const MAX_DETAILS = 6

/**
 * Kickass exposes seeders, leechers and size on the search page, but the info
 * hash lives on each torrent's detail page. Only the best few results are
 * resolved to keep the addon responsive.
 */
export default {
  id: 'kickass',
  label: 'Kickass',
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
      `${BASE_URL}/usearch/${encodeURIComponent(query)}/`,
      { timeout: 12000 },
    )
    const $ = cheerio.load(html)

    const candidates = $('table.data tr')
      .toArray()
      .flatMap((row) => {
        const $row = $(row)
        if (!$row.find('.torrentname a.torType.filmType').length) return []

        const nameLink = $row.find('.torrentname a.cellMainLink').first()
        // The site salts names with "###@" fragments to trip up scrapers.
        const name = nameLink
          .text()
          .replace(/#+@/g, '')
          .trim()
          .replace(/\s+/g, ' ')
        const href = nameLink.attr('href')

        if (!name || !href) return []

        return [
          {
            title: name,
            href,
            seeders: Number($row.find('td.green.center').text()) || 0,
            leechers: Number($row.find('td.red.center').text()) || 0,
            size: parseSize($row.find('td.nobr.center').first().text()),
          },
        ]
      })
      .sort((a, b) => b.seeders - a.seeders)
      .slice(0, MAX_DETAILS)

    const resolved = await Promise.allSettled(
      candidates.map((candidate) => resolveMagnet(candidate)),
    )

    return resolved
      .filter((result) => result.status === 'fulfilled' && result.value)
      .map((result) => result.value)
  },
}

/**
 * @param {{ title: string, href: string, seeders: number, leechers: number, size?: number }} candidate
 * @returns {Promise<import('./index.js').Torrent | null>}
 */
async function resolveMagnet(candidate) {
  const html = await fetchText(`${BASE_URL}${candidate.href}`, { timeout: 12000 })
  const $ = cheerio.load(html)
  const magnet = $('a[href^="magnet:"]').first().attr('href')
  const infoHash = extractInfoHash(magnet)
  if (!infoHash) return null

  return {
    title: candidate.title,
    infoHash,
    seeders: candidate.seeders,
    leechers: candidate.leechers,
    size: candidate.size,
  }
}

function pad(value) {
  return String(value).padStart(2, '0')
}
