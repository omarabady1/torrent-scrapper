/** Words that may sit between a movie title and its year. */
const EDITION_TOKENS = new Set([
  'remastered', 'extended', 'imax', 'uncut', 'unrated', 'directors', 'cut',
  'theatrical', 'special', 'edition', 'criterion', 'repack', 'proper',
])

/** A token that starts the technical part of a name, e.g. "1080p" or "web". */
const QUALITY_TOKEN =
  /^(\d{3,4}[pi]|4k|uhd|hdr|bluray|bdrip|brrip|web|webrip|webdl|hdtv|dvdrip|remux|x26[45]|h26[45]|hevc)$/

/** Country tags used to tell same-named shows apart, e.g. "The Office US". */
const COUNTRY_TOKENS = new Set(['us', 'uk', 'au', 'nz', 'ca'])

/** Release-site prefixes and bracketed tags in front of the real name. */
const NAME_PREFIX =
  /^\s*(?:(?:\[[^\]]*\]|【[^】]*】|(?:www\.)?[\w-]+\.(?:com|org|net|to|io|me|cc|info|xyz|in|mx)\b)\s*[-–:|]?\s*)+/i

const YEAR = /^(19|20)\d\d$/

/**
 * Tells whether a torrent name is the requested movie or episode.
 *
 * Text searches match loosely: "The Bear S03E01" also returns "The Great
 * S03E01 The Bullet or the Bear", and "The Matrix 1999" returns its sequels.
 * The name must start with the title and be followed by the right year (for
 * movies) or the exact episode marker (for series).
 *
 * @param {string} name Torrent name.
 * @param {import('../providers/index.js').SearchContext} context
 * @returns {boolean}
 */
export function matchesRequest(name, { type, title, year, season, episode }) {
  const wanted = normalizeTitle(title)
  // Titles in non-Latin scripts normalize to nothing; do not filter those.
  if (!wanted) return true

  const haystack = normalizeTitle(String(name).replace(NAME_PREFIX, ''))
  if (haystack !== wanted && !haystack.startsWith(`${wanted} `)) return false

  const tokens = haystack.slice(wanted.length).split(' ').filter(Boolean)
  return type === 'series'
    ? matchesEpisode(tokens, season, episode)
    : matchesYear(tokens, year)
}

/**
 * @param {string[]} tokens Name tokens after the title.
 * @param {number} [year]
 * @returns {boolean}
 */
function matchesYear(tokens, year) {
  const next = tokens.find((token) => !EDITION_TOKENS.has(token))
  if (next === undefined) return true
  if (YEAR.test(next)) return !year || Math.abs(Number(next) - year) <= 1
  return QUALITY_TOKEN.test(next)
}

/**
 * Accepts only the single requested episode: season packs and multi-episode
 * torrents would need a file index Stremio cannot pick on its own.
 *
 * @param {string[]} tokens Name tokens after the title.
 * @param {number} [season]
 * @param {number} [episode]
 * @returns {boolean}
 */
function matchesEpisode(tokens, season, episode) {
  if (!season || !episode) return true

  let start = 0
  while (
    start < tokens.length &&
    (YEAR.test(tokens[start]) || COUNTRY_TOKENS.has(tokens[start]))
  ) {
    start += 1
  }

  // The trailing look-ahead rejects ranges such as "S01E01-02" / "S01E01 E02".
  const marker = new RegExp(
    `^(s0*${season} ?e0*${episode}|${season}x0*${episode})(?! e?\\d{1,2}( |$))( |$)`,
  )
  return marker.test(tokens.slice(start).join(' '))
}

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeTitle(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
}
