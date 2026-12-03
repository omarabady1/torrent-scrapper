import sdk from 'stremio-addon-sdk'
import { resolveMeta } from './meta.js'
import { searchProviders } from './providers/index.js'
import { parseStremioId } from './util/id.js'
import { detectQuality } from './util/quality.js'
import { formatBytes } from './util/torrent.js'

const { addonBuilder } = sdk

const MAX_STREAMS = Number(process.env.MAX_STREAMS) || 30

const TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
]

export const manifest = {
  id: 'org.community.torrentscraper',
  version: '1.0.0',
  name: 'Torrent Scraper',
  description:
    'Aggregates public torrent indexes (YTS, The Pirate Bay, EZTV, 1337x) ' +
    'into Stremio streams.',
  types: ['movie', 'series'],
  resources: ['stream'],
  idPrefixes: ['tt'],
  catalogs: [],
}

const builder = new addonBuilder(manifest)

builder.defineStreamHandler(async ({ type, id }) => {
  if (type !== 'movie' && type !== 'series') return { streams: [] }

  const { imdbId, season, episode } = parseStremioId(type, id)
  if (!imdbId) return { streams: [] }

  try {
    const meta = await resolveMeta(type, imdbId)
    if (!meta) {
      console.warn(`No metadata found for ${type} ${imdbId}`)
      return { streams: [] }
    }

    const torrents = await searchProviders({
      type,
      imdbId,
      title: meta.name,
      year: meta.year,
      season,
      episode,
    })

    return { streams: toStreams(torrents, type) }
  } catch (error) {
    console.error(`Stream handler failed for ${type} ${id}:`, error)
    return { streams: [] }
  }
})

/**
 * Converts scraped torrents into Stremio stream objects.
 *
 * @param {import('./providers/index.js').Torrent[]} torrents
 * @param {'movie' | 'series'} type
 * @returns {object[]}
 */
function toStreams(torrents, type) {
  const seen = new Set()
  const unique = torrents.filter((torrent) => {
    const hash = torrent.infoHash?.toLowerCase()
    if (!hash || seen.has(hash)) return false
    seen.add(hash)
    return true
  })

  return unique
    .map((torrent) => ({ torrent, quality: detectQuality(torrent.title) }))
    .sort(
      (a, b) =>
        b.quality.rank - a.quality.rank ||
        (b.torrent.seeders ?? 0) - (a.torrent.seeders ?? 0),
    )
    .slice(0, MAX_STREAMS)
    .map(({ torrent, quality }) => ({
      name: `${torrent.provider}\n${quality.label}`,
      title: [
        torrent.title,
        `${formatBytes(torrent.size)} · ${torrent.seeders ?? 0} seeders`,
      ].join('\n'),
      infoHash: torrent.infoHash,
      sources: TRACKERS.map((tracker) => `tracker:${tracker}`),
      behaviorHints: {
        bingeGroup: `torrentscraper-${quality.label}`,
        ...(type === 'series' ? { filename: torrent.title } : {}),
      },
    }))
}

export { builder }
