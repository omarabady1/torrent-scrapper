import * as cheerio from 'cheerio'
import { fetchText } from '../util/http.js'
import { groupFromSlug } from '../util/release.js'
import { parseSize } from '../util/torrent.js'

const BASE_URL = process.env.LIMETORRENTS_URL || 'https://www.limetorrents.lol'

/**
 * LimeTorrents lists the info hash inside the itorrents download link on the
 * search page, so no detail request is needed per result.
 */
export default {
  id: 'limetorrents',
  label: 'LimeTorrents',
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

    const slug = query.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '')
    const html = await fetchText(
      `${BASE_URL}/search/all/${encodeURIComponent(slug)}/`,
      { timeout: 12000 },
    )
    const $ = cheerio.load(html)

    const candidates = $('table.table2 tr')
      .toArray()
      .flatMap((row) => {
        const $row = $(row)
        const nameLink = $row.find('.tt-name a').last()
        const href = nameLink.attr('href') ?? ''
        const rawName = nameLink.text().trim()
        const name = resolveName(rawName, href)
        const group = rawName.endsWith('..') ? groupFromSlug(href) : undefined
        const downloadHref = $row.find('.tt-name a').first().attr('href') ?? ''
        const infoHash = /([a-f0-9]{40})/i.exec(downloadHref)?.[1]

        if (!name || !infoHash) return []

        return [
          {
            title: name,
            group,
            infoHash,
            seeders: Number($row.find('td.tdseed').text()) || 0,
            leechers: Number($row.find('td.tdleech').text()) || 0,
            size: parseSize($row.find('td.tdnormal').eq(1).text()),
            category: $row.find('td.tdnormal').first().text().toLowerCase(),
          },
        ]
      })

    const wanted = type === 'series' ? /tv shows|anime/ : /movies/
    const filtered = candidates.filter((candidate) =>
      wanted.test(candidate.category),
    )
    const usable = filtered.length ? filtered : candidates

    return usable.map(({ category, ...torrent }) => torrent)
  },
}

function pad(value) {
  return String(value).padStart(2, '0')
}

/**
 * LimeTorrents shortens long names in the table but keeps the full name in the
 * detail URL. The full name matters because it carries the codec and release
 * group.
 *
 * @param {string} name
 * @param {string} href
 * @returns {string}
 */
function resolveName(name, href) {
  if (!name.endsWith('..')) return name

  const slug = /^\/(.+)-torrent-\d+\.html$/.exec(href)?.[1]
  if (!slug) return name

  return slug.replace(/-/g, ' ').trim()
}
