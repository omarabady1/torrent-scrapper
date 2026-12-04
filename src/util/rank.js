/**
 * Orders streams by how likely they are to play well, not by raw size.
 *
 * 1. Movies: YTS releases first. They are small, well seeded, H.264/AAC
 *    encodes that start fast and play on every Stremio client.
 * 2. Preferred release groups (MeGusta, TheCuteness by default): consistent
 *    encodes that stream reliably. MeGusta's ~0.5 GB HEVC episodes start fast
 *    even from a handful of seeders.
 * 3. Healthy swarms first: a torrent with few seeders stalls on loading
 *    whatever its quality.
 * 4. Resolution: 1080p, then 720p, then 2160p. 4K files run 5-15 GB per
 *    episode and buffer on most connections.
 * 5. Compatibility: H.264 plays everywhere; H.265 needs hardware or player
 *    support, and Dolby Vision without an HDR fallback shows wrong colors on
 *    screens that lack it. Oversized files (REMUXes) buffer when streamed.
 * 6. Seeders.
 */

const HEALTHY_SEEDERS = Number(process.env.HEALTHY_SEEDERS) || 10
const MIN_SEEDERS = 2

const PREFERRED_GROUPS = new Set(
  (process.env.PREFERRED_GROUPS ?? 'MeGusta,TheCuteness')
    .split(',')
    .map((group) => group.trim().toLowerCase())
    .filter(Boolean),
)

/** Above these sizes a file streams poorly over a typical connection. */
const GB = 1024 ** 3
const OVERSIZED_BYTES = { movie: 25 * GB, series: 6 * GB }

const RESOLUTION_PREFERENCE = {
  '1080p': 6,
  '720p': 5,
  '2160p': 4,
  '1440p': 4,
  '576p': 3,
  '480p': 3,
  SD: 2,
  Unknown: 1,
  CAM: 0,
}

/**
 * @typedef {{
 *   torrent: import('../providers/index.js').Torrent,
 *   release: import('./release.js').Release
 * }} Candidate
 */

/**
 * Sorts candidates best first, returning a new array.
 *
 * @param {Candidate[]} candidates
 * @param {'movie' | 'series'} type
 * @returns {Candidate[]}
 */
export function rankStreams(candidates, type) {
  return candidates
    .map((candidate) => ({ candidate, keys: sortKeys(candidate, type) }))
    .sort((a, b) => compareKeys(b.keys, a.keys))
    .map(({ candidate }) => candidate)
}

/**
 * @param {Candidate} candidate
 * @param {'movie' | 'series'} type
 * @returns {number[]} Higher is better, most significant first.
 */
function sortKeys({ torrent, release }, type) {
  const seeders = torrent.seeders ?? 0
  const alive = seeders >= MIN_SEEDERS
  return [
    type === 'movie' && isYts(torrent) && alive ? 1 : 0,
    isPreferredGroup(release.group) && alive ? 1 : 0,
    seeders >= HEALTHY_SEEDERS ? 2 : alive ? 1 : 0,
    RESOLUTION_PREFERENCE[release.resolution] ?? 1,
    compatibility(torrent, release, type),
    seeders,
  ]
}

/**
 * @param {import('../providers/index.js').Torrent} torrent
 * @param {import('./release.js').Release} release
 * @param {'movie' | 'series'} type
 * @returns {number}
 */
function compatibility(torrent, release, type) {
  const dolbyVisionOnly = release.hdr.length === 1 && release.hdr[0] === 'DV'
  const oversized = (torrent.size ?? 0) > OVERSIZED_BYTES[type]
  if (dolbyVisionOnly || oversized) return 0
  return release.codec === 'H.264' ? 2 : 1
}

/**
 * @param {string} [group]
 * @returns {boolean}
 */
function isPreferredGroup(group) {
  return Boolean(group) && PREFERRED_GROUPS.has(group.toLowerCase())
}

/**
 * @param {import('../providers/index.js').Torrent} torrent
 * @returns {boolean}
 */
function isYts(torrent) {
  return (
    torrent.provider === 'YTS' ||
    torrent.group === 'YTS' ||
    /\b(yts|yify)\b/i.test(torrent.title)
  )
}

/**
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
function compareKeys(a, b) {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index]
  }
  return 0
}
