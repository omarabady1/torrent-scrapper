/**
 * Live peer counts from public trackers.
 *
 * Index sites show seeder counts that can be weeks old, so a torrent listed
 * with hundreds of seeders may be dead and never start in Stremio. Trackers
 * answer a "scrape" for many info hashes in one HTTP request with the swarm
 * as it is now.
 */

const SCRAPE_URLS = (
  process.env.SCRAPE_TRACKERS ||
  'http://tracker.opentrackr.org:1337/scrape,http://open.tracker.cl:1337/scrape'
)
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean)

/** Hashes per request; trackers cap how many one scrape may ask for. */
const BATCH_SIZE = 50
const SCRAPE_TIMEOUT_MS = Number(process.env.SCRAPE_TIMEOUT_MS) || 4000

/**
 * @param {string[]} infoHashes 40-character hex info hashes.
 * @returns {Promise<Map<string, { seeders: number, leechers: number }>>}
 *   Keyed by lower-case hash; holds the highest counts any tracker reported.
 *   Empty when every tracker failed.
 */
export async function scrapePeers(infoHashes) {
  const hashes = [
    ...new Set(
      infoHashes
        .map((hash) => String(hash).toLowerCase())
        .filter((hash) => /^[a-f0-9]{40}$/.test(hash)),
    ),
  ]
  const batches = []
  for (let index = 0; index < hashes.length; index += BATCH_SIZE) {
    batches.push(hashes.slice(index, index + BATCH_SIZE))
  }

  const results = await Promise.allSettled(
    SCRAPE_URLS.flatMap((url) => batches.map((batch) => scrape(url, batch))),
  )

  const peers = new Map()
  for (const result of results) {
    if (result.status !== 'fulfilled') continue
    for (const [hash, counts] of result.value) {
      const known = peers.get(hash)
      peers.set(hash, {
        seeders: Math.max(known?.seeders ?? 0, counts.seeders),
        leechers: Math.max(known?.leechers ?? 0, counts.leechers),
      })
    }
  }
  return peers
}

/**
 * @param {string} url
 * @param {string[]} hashes
 * @returns {Promise<Map<string, { seeders: number, leechers: number }>>}
 */
async function scrape(url, hashes) {
  const query = hashes
    .map((hash) => `info_hash=${percentEncodeHex(hash)}`)
    .join('&')
  const response = await fetch(`${url}?${query}`, {
    signal: AbortSignal.timeout(SCRAPE_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`Scrape ${url} failed with ${response.status}`)

  const body = decodeBencode(Buffer.from(await response.arrayBuffer()))
  const files = body?.files ?? {}
  const peers = new Map()
  for (const [rawHash, stats] of Object.entries(files)) {
    peers.set(Buffer.from(rawHash, 'latin1').toString('hex'), {
      seeders: Number(stats?.complete) || 0,
      leechers: Number(stats?.incomplete) || 0,
    })
  }
  return peers
}

/**
 * @param {string} hex
 * @returns {string}
 */
function percentEncodeHex(hex) {
  return hex.replace(/../g, (byte) => `%${byte}`)
}

/**
 * Decodes the bencoded reply of a scrape. Byte strings come back as latin1
 * strings so the binary info-hash keys survive the round trip.
 *
 * @param {Buffer} buffer
 * @returns {any}
 */
export function decodeBencode(buffer) {
  let position = 0

  function next() {
    const marker = buffer[position]

    if (marker === 0x69 /* i */) {
      const end = buffer.indexOf(0x65 /* e */, position)
      const value = Number(buffer.toString('latin1', position + 1, end))
      position = end + 1
      return value
    }

    if (marker === 0x6c /* l */ || marker === 0x64 /* d */) {
      position += 1
      const list = []
      while (buffer[position] !== 0x65) list.push(next())
      position += 1
      if (marker === 0x6c) return list

      const dict = {}
      for (let index = 0; index < list.length; index += 2) {
        dict[list[index]] = list[index + 1]
      }
      return dict
    }

    const colon = buffer.indexOf(0x3a /* : */, position)
    if (colon === -1) throw new Error('Invalid bencode')
    const length = Number(buffer.toString('latin1', position, colon))
    const start = colon + 1
    position = start + length
    return buffer.toString('latin1', start, position)
  }

  return next()
}
