import sdk from 'stremio-addon-sdk'
import { resolveMeta } from './meta.js'
import { searchProviders } from './providers/index.js'
import { parseStremioId } from './util/id.js'
import { rankStreams } from './util/rank.js'
import { describeRelease } from './util/release.js'
import { formatBytes } from './util/torrent.js'

const { addonBuilder } = sdk

const MAX_STREAMS = Number(process.env.MAX_STREAMS) || 30

/**
 * Announced alongside DHT so Stremio finds peers quickly. More live trackers
 * mean a faster start, especially for small swarms.
 */
const TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'http://tracker.opentrackr.org:1337/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.tracker.cl:1337/announce',
  'udp://explodie.org:6969/announce',
  'udp://tracker.theoks.net:6969/announce',
  'udp://tracker.qu.ax:6969/announce',
  'udp://tracker.srv00.com:6969/announce',
  'udp://tracker.dler.org:6969/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'udp://opentracker.io:6969/announce',
  'udp://tracker-udp.gbitt.info:80/announce',
  // Also seen on magnets that start reliably in Stremio.
  'udp://zer0day.ch:1337/announce',
  'udp://tracker.publictracker.xyz:6969/announce',
  'udp://wepzone.net:6969/announce',
  'udp://tracker.filemail.com:6969/announce',
  'udp://tracker.bittor.pw:1337/announce',
  'udp://tracker.corpscorp.online:80/announce',
  'udp://tracker.004430.xyz:1337/announce',
  'udp://t.overflow.biz:6969/announce',
  'udp://tracker.peerfect.org:6969/announce',
  'udp://tracker.auctor.tv:6969/announce',
  'udp://evan.im:6969/announce',
  'udp://open.ftorrent.com:443/announce',
]

export const manifest = {
  id: 'org.community.torrentscraper',
  version: '1.3.0',
  name: 'Torrent Scraper',
  description:
    'Aggregates public torrent indexes (YTS, Knaben, The Pirate Bay, EZTV, ' +
    '1337x, LimeTorrents, Kickass, Nyaa, Torrents.csv) into Stremio streams.',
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
  const candidates = torrents.map((torrent) => ({
    torrent,
    release: describeRelease(torrent.title, torrent.group),
  }))

  return rankStreams(candidates, type)
    .slice(0, MAX_STREAMS)
    .map(({ torrent, release }) => ({
      name: joinParts([release.resolution, release.source]),
      title: describeStream(torrent, release),
      infoHash: torrent.infoHash,
      sources: [
        ...TRACKERS.map((tracker) => `tracker:${tracker}`),
        `dht:${torrent.infoHash}`,
      ],
      behaviorHints: {
        bingeGroup: [
          'torrentscraper',
          release.resolution,
          release.group ?? release.codec,
        ]
          .filter(Boolean)
          .join('-'),
      },
    }))
}

/**
 * One short line per detail, each led by an icon, leaving out what the
 * torrent name does not state.
 *
 * @param {import('./providers/index.js').Torrent} torrent
 * @param {import('./util/release.js').Release} release
 * @returns {string}
 */
export function describeStream(torrent, release) {
  const lines = [
    `👤 ${torrent.seeders ?? 0} seeders · ${torrent.leechers ?? 0} peers`,
    line('🎞️', [release.codec, ...release.hdr, release.bitDepth]),
    line('🔊', [
      release.audio,
      release.channels,
      release.languages.join(' '),
    ]),
    line('💬', [release.subtitles.join(' ')]),
    torrent.size ? `💾 ${formatBytes(torrent.size)}` : undefined,
    line('🏷️', [release.group]),
    line('🔍', [torrent.provider]),
  ]
  return lines.filter(Boolean).join('\n')
}

/**
 * @param {string} icon
 * @param {Array<string | undefined>} parts
 * @returns {string | undefined}
 */
function line(icon, parts) {
  const text = joinParts(parts)
  return text ? `${icon} ${text}` : undefined
}

/**
 * @param {Array<string | undefined>} parts
 * @returns {string}
 */
function joinParts(parts) {
  return parts.filter(Boolean).join(' · ')
}

export { builder }
