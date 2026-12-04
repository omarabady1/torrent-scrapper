import { createCache } from '../util/cache.js'
import eztv from './eztv.js'
import kickass from './kickass.js'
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
 * @property {string} [provider]
 * @property {string} [group] Release group when the listing truncates it.
 */

/** Add new scrapers here; each one only needs to match the provider shape. */
export const providers = [
  yts,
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
    active.map((provider) =>
      withTimeout(provider.search(context), SEARCH_TIMEOUT_MS, provider.id),
    ),
  )

  const torrents = []
  settled.forEach((result, index) => {
    const provider = active[index]
    if (result.status === 'fulfilled') {
      torrents.push(
        ...result.value.map((torrent) => ({
          ...torrent,
          provider: provider.label,
        })),
      )
    } else {
      console.warn(`[${provider.id}] ${result.reason?.message ?? result.reason}`)
    }
  })

  cache.set(key, torrents)
  return torrents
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
        const torrents = await withTimeout(
          provider.search(context),
          SEARCH_TIMEOUT_MS,
          provider.id,
        )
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
