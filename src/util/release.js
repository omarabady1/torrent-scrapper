const CAM_PATTERN = /\b(hdcam|camrip|cam|hdts|telesync|telecine|ts)\b/i

const RESOLUTIONS = [
  { label: '2160p', rank: 5, re: /\b2160p\b/i },
  { label: '1080p', rank: 4, re: /\b1080p\b/i },
  { label: '720p', rank: 3, re: /\b720p\b/i },
  { label: '480p', rank: 2, re: /\b480p\b/i },
]

const UHD_PATTERN = /\b(4k|uhd)\b/i

const SOURCES = [
  { label: 'REMUX', re: /\bremux\b/i },
  { label: 'BluRay', re: /\b(bluray|blu-ray|bdrip|brrip)\b/i },
  { label: 'WEB-DL', re: /\bweb[- .]?dl\b/i },
  { label: 'WEBRip', re: /\bweb[- .]?rip\b/i },
  { label: 'HDTV', re: /\bhdtv\b/i },
  { label: 'DVDRip', re: /\b(dvdrip|dvdscr|dvd)\b/i },
  { label: 'HDCAM', re: /\b(hdcam|camrip|cam|ts)\b/i },
]

const CODECS = [
  { label: 'x265', re: /\b(x265|h[ .]?265|hevc)\b/i },
  { label: 'x264', re: /\b(x264|h[ .]?264|avc)\b/i },
  { label: 'AV1', re: /\bav1\b/i },
  { label: 'VP9', re: /\bvp9\b/i },
  { label: 'XviD', re: /\bxvid\b/i },
]

const AUDIOS = [
  { label: 'Atmos', re: /\batmos\b/i },
  { label: 'TrueHD', re: /\btruehd\b/i },
  { label: 'DTS-HD', re: /\bdts[- .]?hd\b/i },
  { label: 'DTS', re: /\bdts\b/i },
  { label: 'DD+', re: /\bdd\+|\bddp|\beac3\b/i },
  { label: 'AC3', re: /\b(ac3|dd5[ .]?1|dd7[ .]?1)\b/i },
  { label: 'AAC', re: /\baac\b/i },
  { label: 'FLAC', re: /\bflac\b/i },
]

const HDR_PATTERN = /\b(hdr10\+?|hdr|dolby[ .]?vision|dovi|dv)\b/i

/** Tokens that look like a trailing group but are actually formats or tags. */
const GROUP_BLOCKLIST = new Set([
  'x264', 'x265', 'h264', 'h265', 'hevc', 'avc', 'av1', 'vp9', 'xvid',
  'aac', 'ac3', 'eac3', 'ddp', 'dts', 'truehd', 'atmos', 'flac', 'opus',
  'web', 'webdl', 'webrip', 'bluray', 'brrip', 'bdrip', 'hdtv', 'remux',
  'proper', 'repack', 'internal', 'multi', 'dual', 'subs', 'subbed',
  'dubbed', 'amzn', 'nf', 'dsnp', 'hmax', 'atvp',
  'hdr', 'hdr10', 'hdr10plus', 'sdr', 'dv', 'dolby', 'vision',
  '10bit', '8bit', 'uhd', '4k',
  'ita', 'eng', 'spa', 'fre', 'ger', 'rus', 'jpn', 'kor', 'chi', 'por',
  'hin', 'tam', 'tel', 'vff', 'vf', 'vostfr',
])

/**
 * Describes the technical details advertised in a torrent name.
 *
 * Release groups such as FLUX, PSA, MeGusta and TheCuteness are not sites;
 * they are the tags found at the end of a filename (e.g. `...-FLUX`). This
 * helper surfaces them along with resolution, source, codec and audio.
 *
 * @param {string} title
 * @param {string} [groupHint] Release group read from a truncated listing.
 * @returns {{
 *   resolution: string,
 *   rank: number,
 *   source?: string,
 *   codec?: string,
 *   audio?: string,
 *   hdr: boolean,
 *   group?: string
 * }}
 */
export function describeRelease(title = '', groupHint) {
  const { resolution, rank } = detectResolution(title)

  return {
    resolution,
    rank,
    source: firstMatch(title, SOURCES),
    codec: firstMatch(title, CODECS),
    audio: firstMatch(title, AUDIOS),
    hdr: HDR_PATTERN.test(title),
    group: detectGroup(title) ?? groupHint,
  }
}

/**
 * @param {string} title
 * @returns {{ resolution: string, rank: number }}
 */
function detectResolution(title) {
  if (CAM_PATTERN.test(title)) return { resolution: 'CAM', rank: 0 }

  for (const pattern of RESOLUTIONS) {
    if (pattern.re.test(title)) {
      return { resolution: pattern.label, rank: pattern.rank }
    }
  }

  if (UHD_PATTERN.test(title)) return { resolution: '2160p', rank: 5 }

  return { resolution: 'SD', rank: 1 }
}

/**
 * @param {string} title
 * @param {{ label: string, re: RegExp }[]} patterns
 * @returns {string | undefined}
 */
function firstMatch(title, patterns) {
  for (const pattern of patterns) {
    if (pattern.re.test(title)) return pattern.label
  }
  return undefined
}

/**
 * @param {string} title
 * @returns {string | undefined}
 */
function detectGroup(title) {
  const cleaned = String(title)
    .replace(/\.(mkv|mp4|avi|mov|m4v|wmv)$/i, '')
    .trim()

  const leading = /^\[([^\]]{2,30})\]/.exec(cleaned)
  if (leading && !isGroupToken(leading[1])) return leading[1].trim()

  const trailing =
    /-([A-Za-z][A-Za-z0-9]{1,19})(?:\[[^\]]*\])?$/.exec(cleaned)
  if (trailing && !isGroupToken(trailing[1])) return trailing[1]

  const bracket = /\[([A-Za-z][A-Za-z0-9]{1,19})\]$/.exec(cleaned)
  if (bracket && !isGroupToken(bracket[1])) return bracket[1]

  return undefined
}

/**
 * Reads a release group from the end of a URL slug. Used when a listing
 * truncates the display name but the link still carries the full name.
 *
 * @param {string} slug
 * @returns {string | undefined}
 */
export function groupFromSlug(slug = '') {
  const cleaned = decode(String(slug))
    .replace(/^\//, '')
    .replace(/-torrent-\d+\.html$/i, '')
  const token = cleaned.split('-').filter(Boolean).at(-1)?.trim()

  if (!token || !/^[A-Za-z][A-Za-z0-9]{2,29}$/.test(token)) return undefined
  if (isGroupToken(token)) return undefined
  return token
}

/**
 * @param {string} value
 * @returns {string}
 */
function decode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return String(value)
  }
}

/**
 * @param {string} token
 * @returns {boolean}
 */
function isGroupToken(token) {
  const normalized = token.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (normalized.length < 3) return true
  if (GROUP_BLOCKLIST.has(normalized)) return true
  if (GROUP_BLOCKLIST.has(normalized.replace(/\d+$/, ''))) return true
  for (const blocked of GROUP_BLOCKLIST) {
    if (blocked.length > normalized.length && blocked.startsWith(normalized)) {
      return true
    }
  }
  return /^\d{3,4}p$/.test(normalized) || /^\d+$/.test(normalized)
}
