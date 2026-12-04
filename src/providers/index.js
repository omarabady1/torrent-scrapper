import { createCache } from '../util/cache.js'
import { matchesRequest } from '../util/match.js'
import { describeRelease } from '../util/release.js'
import { scrapePeers } from '../util/scrape.js'
import eztv from './eztv.js'
import kickass from './kickass.js'
import knaben from './knaben.js'
import limetorrents from './limetorrents.js'
import nyaa from './nyaa.js'
import piratebay from './piratebay.js'
import torrentscsv from './torrentscsv.js'
import x1337 from './x1337.js'
import yts from './yts.js'

/**
 * @typedef {Object} SearchContext
 * @property {'movie' | 'series'} type
 * @property {string} imdbId
 * @property {string} title
 * @property {number} [year]
 * @property {number} [season]
 * @property {number} [episode]
 *
 * @typedef {Object} Torrent
 * @property {string} title
 * @property {string} infoHash
 * @property {number} [seeders]
 * @property {number} [leechers]
 * @property {number} [size]
 * @property {string} [provider] Defaults to the provider's label.
 * @property {string} [group] Release group when the listing truncates it.
 * @property {boolean} [livePeers] Peer counts come from a tracker scrape.
 *
 * @typedef {Object} Provider
 * @property {string} id
 * @property {string} label
 * @property {Array<'movie' | 'series'>} types
 * @property {false} [titleFilter] Set to false when results are already
 *   matched by IMDB id, or named differently from Cinemeta (anime).
 * @property {(context: SearchContext) => Promise<Torrent[]>} search
 */

/**
 * Add new scrapers here; each one only needs to match the provider shape.
 *
 * @type {Provider[]}
 */
export const providers = [
  yts,
  knaben,
  piratebay,
  eztv,
  x1337,
  limetorrents,
  kickass,
  nyaa,
  torrentscsv,
]

const SEARCH_TIMEOUT_MS = Number(process.env.SEARCH_TIMEOUT_MS) || 15000
const cache = createCache({
  ttlMs: Number(process.env.SEARCH_CACHE_TTL_MS) || 10 * 60 * 1000,
  max: 500,
})

/**
 * Runs every provider that supports the requested type and merges the results.
 *
 * A failing provider never fails the request: its error is logged and the
 * remaining results are returned.
 *
 * @param {SearchContext} context
 * @returns {Promise<Torrent[]>}
 */
export async function searchProviders(context) {
  const key = JSON.stringify(context)
  const cached = cache.get(key)
  if (cached !== undefined) return cached

  const active = providers.filter((provider) =>
    provider.types.includes(context.type),
  )
  const settled = await Promise.allSettled(
    active.map((provider) => runProvider(provider, context)),
  )

  const torrents = []
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      torrents.push(...result.value)
    } else {
      const provider = active[index]
      console.warn(`[${provider.id}] ${result.reason?.message ?? result.reason}`)
    }
  })

  const merged = await withLivePeers(mergeDuplicates(torrents))
  cache.set(key, merged)
  return merged
}

/**
 * Replaces index-reported peer counts with what trackers see right now.
 * Torrents the trackers do not know keep their reported counts.
 *
 * @param {Torrent[]} torrents
 * @returns {Promise<Torrent[]>}
 */
async function withLivePeers(torrents) {
  let live
  try {
    live = await scrapePeers(torrents.map((torrent) => torrent.infoHash))
  } catch (error) {
    console.warn(`[scrape] ${error.message}`)
    return torrents
  }

  return torrents.map((torrent) => {
    const peers = live.get(torrent.infoHash)
    return peers ? { ...torrent, ...peers, livePeers: true } : torrent
  })
}

/**
 * Searches one provider, labels its torrents and drops the ones that are not
 * the requested movie or episode.
 *
 * @param {Provider} provider
 * @param {SearchContext} context
 * @returns {Promise<Torrent[]>}
 */
async function runProvider(provider, context) {
  const torrents = await withTimeout(
    provider.search(context),
    SEARCH_TIMEOUT_MS,
    provider.id,
  )

  return torrents
    .filter(
      (torrent) =>
        provider.titleFilter === false || matchesRequest(torrent.title, context),
    )
    .map((torrent) => ({
      ...torrent,
      title: stripEllipsis(torrent.title),
      provider: torrent.provider ?? provider.label,
    }))
}

/**
 * Collapses torrents several indexes report under the same info hash.
 *
 * Indexes cut long names short (The Pirate Bay keeps 64 characters), and the
 * cut-off part often holds the codec and release group, so the name that
 * reveals the most details wins, then the longer one. Peer counts are the
 * highest any index reported.
 *
 * @param {Torrent[]} torrents
 * @returns {Torrent[]}
 */
export function mergeDuplicates(torrents) {
  const byHash = new Map()

  for (const torrent of torrents) {
    const hash = torrent.infoHash?.toLowerCase()
    if (!hash) continue

    const existing = byHash.get(hash)
    if (!existing) {
      byHash.set(hash, { ...torrent, infoHash: hash })
      continue
    }

    if (nameDetail(torrent.title) > nameDetail(existing.title)) {
      existing.title = torrent.title
    }
    existing.seeders = Math.max(existing.seeders ?? 0, torrent.seeders ?? 0)
    existing.leechers = Math.max(existing.leechers ?? 0, torrent.leechers ?? 0)
    existing.size ??= torrent.size
    existing.group ??= torrent.group
  }

  return [...byHash.values()]
}

/**
 * Scores how much a name tells about a release, to choose between names.
 *
 * @param {string} [title]
 * @returns {number}
 */
function nameDetail(title = '') {
  const release = describeRelease(title)
  const facts = [
    release.resolution !== 'Unknown',
    release.source,
    release.codec,
    release.audio,
    release.channels,
    release.group,
  ].filter(Boolean).length
  // Facts decide; length only breaks ties.
  return facts * 1000 + Math.min(title.length, 999)
}

/**
 * @param {string} title
 * @returns {string}
 */
function stripEllipsis(title = '') {
  return String(title).replace(/\s*(\.{2,}|…)\s*$/, '').trim()
}

/**
 * Runs every provider and reports its outcome. Used by the `/debug` endpoint
 * to show which indexes a deployment can actually reach.
 *
 * @param {SearchContext} context
 * @returns {Promise<Array<{
 *   id: string,
 *   label: string,
 *   ok: boolean,
 *   count: number,
 *   ms: number,
 *   error?: string
 * }>>}
 */
export async function diagnoseProviders(context) {
  const active = providers.filter((provider) =>
    provider.types.includes(context.type),
  )

  return Promise.all(
    active.map(async (provider) => {
      const started = Date.now()
      try {
        const torrents = await runProvider(provider, context)
        return {
          id: provider.id,
          label: provider.label,
          ok: true,
          count: torrents.length,
          ms: Date.now() - started,
        }
      } catch (error) {
        return {
          id: provider.id,
          label: provider.label,
          ok: false,
          count: 0,
          ms: Date.now() - started,
          error: String(error?.message ?? error),
        }
      }
    }),
  )
}

function withTimeout(promise, ms, label) {
  let timer
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} timed out after ${ms}ms`)),
        ms,
      )
    }),
  ])
}
