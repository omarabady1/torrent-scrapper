/*
 * Every pattern below runs on a normalized name: dots, underscores and
 * brackets become spaces, so "H.264", "H 264" and "DDP5.1" / "DDP5 1" (the
 * forms different indexes produce for the same release) read the same way.
 */

const RESOLUTIONS = [
  { label: '2160p', rank: 6, re: /\b(2160p|4320p|3840x2160)\b/ },
  { label: '1440p', rank: 5, re: /\b1440p\b/ },
  { label: '1080p', rank: 4, re: /\b(1080[pi]|1920x1080)\b/ },
  { label: '720p', rank: 3, re: /\b(720p|1280x720)\b/ },
  { label: '576p', rank: 2, re: /\b576p\b/ },
  { label: '480p', rank: 2, re: /\b(480p|360p)\b/ },
]

/** "UHD"/"4K" can describe the source, so an explicit resolution wins. */
const UHD = /\b(4k|uhd)\b/

const CAM = /\b(hdcam|camrip|cam|hdts|telesync|telecine|ts)\b/

/** Sources that only exist in standard definition. */
const SD_HINT = /\b(dvdrip|dvdscr|dvd|xvid|divx|mp4 mobile|480p)\b/

const SOURCES = [
  { label: 'REMUX', re: /\b(bd)?remux\b/ },
  { label: 'BluRay', re: /\b(blu ?ray|bdrip|brrip|bd25|bd50)\b/ },
  { label: 'WEB-DL', re: /\bweb[- ]?dl\b/ },
  { label: 'WEBRip', re: /\bweb[- ]?rip\b/ },
  { label: 'WEB', re: /\bweb\b/ },
  { label: 'HDRip', re: /\bhdrip\b/ },
  { label: 'HDTV', re: /\b(hdtv|pdtv|tvrip|dsr)\b/ },
  { label: 'DVDRip', re: /\b(dvdrip|dvdscr|dvd5|dvd9|dvd)\b/ },
  { label: 'CAM', re: CAM },
]

const CODECS = [
  // Index names are often cut off mid-token, e.g. "... 1080p HEV".
  { label: 'H.265', re: /\b(x ?265|h ?265|hevc|hev$)\b/ },
  { label: 'H.264', re: /\b(x ?264|h ?264|avc)\b/ },
  { label: 'AV1', re: /\bav1\b/ },
  { label: 'VP9', re: /\bvp9\b/ },
  { label: 'XviD', re: /\bxvid\b/ },
  { label: 'DivX', re: /\bdivx\b/ },
  { label: 'MPEG-2', re: /\bmpeg ?2\b/ },
]

const BIT_DEPTHS = [
  { label: '12-bit', re: /\b12 ?bit\b/ },
  { label: '10-bit', re: /\b(10 ?bit|10b|hi10p?)\b/ },
]

const HDR_FORMATS = [
  { label: 'HDR10+', re: /\bhdr10(\+|plus)/ },
  { label: 'HDR10', re: /\bhdr10\b(?!\+)/ },
  { label: 'HDR', re: /\bhdr\b/ },
]

const DOLBY_VISION = /\b(dv|dovi|dolby ?vision)\b/

const AUDIOS = [
  { label: 'TrueHD', re: /\btrue ?hd/ },
  { label: 'DTS-HD MA', re: /\bdts[- ]?hd[- ]?ma\b/ },
  { label: 'DTS:X', re: /\bdts[- :]?x\b/ },
  { label: 'DTS-HD', re: /\bdts[- ]?hd\b/ },
  { label: 'DTS', re: /\bdts/ },
  { label: 'DD+', re: /\b(ddp|dd\+|e-?ac-?3)/ },
  { label: 'DD', re: /\b(dd|ac-?3|dolby digital)(\d|\b)/ },
  { label: 'FLAC', re: /\bflac/ },
  { label: 'Opus', re: /\bopus\b/ },
  { label: 'AAC', re: /\baac/ },
  { label: 'MP3', re: /\bmp3\b/ },
  { label: 'PCM', re: /\bl?pcm\b/ },
]

const ATMOS = /\batmos\b/

/** "DDP5 1", "AAC2 0", "7 1" (dots are already spaces) and "6CH" forms. */
const CHANNELS = /(?<!\d)([2567]) ([01])(?!\d)/
const CHANNEL_COUNTS = { '2ch': '2.0', '6ch': '5.1', '8ch': '7.1' }
const CHANNEL_LAYOUTS = new Set(['2.0', '2.1', '5.0', '5.1', '6.1', '7.1'])

/** Audio languages advertised in the name, shown as flags. */
const LANGUAGES = [
  { flag: '🇺🇸', re: /\b(eng|english|english dub)\b/ },
  { flag: '🇮🇹', re: /\b(ita|italian)\b/ },
  { flag: '🇫🇷', re: /\b(fre|fra|french|truefrench|vff|vfq|vf2|vfi)\b/ },
  { flag: '🇩🇪', re: /\b(ger|deu|german)\b/ },
  { flag: '🇪🇸', re: /\b(spa|spanish|castellano|esp)\b/ },
  { flag: '🇲🇽', re: /\blatino\b/ },
  { flag: '🇧🇷', re: /\b(dublado|pt ?br|brazilian)\b/ },
  { flag: '🇵🇹', re: /\bportuguese\b/ },
  { flag: '🇷🇺', re: /\b(rus|russian)\b/ },
  { flag: '🇺🇦', re: /\b(ukr|ukrainian)\b/ },
  { flag: '🇵🇱', re: /\b(pol|polish|pldub|pl)\b/ },
  { flag: '🇳🇱', re: /\b(dut|dutch)\b/ },
  { flag: '🇹🇷', re: /\b(tur|turkish)\b/ },
  { flag: '🇸🇦', re: /\b(ara|arabic)\b/ },
  { flag: '🇮🇳', re: /\b(hin|hindi|tam|tamil|tel|telugu|mal|malayalam|kan|kannada)\b/ },
  { flag: '🇯🇵', re: /\b(jpn|jap|japanese)\b/ },
  { flag: '🇰🇷', re: /\b(kor|korean)\b/ },
  { flag: '🇨🇳', re: /\b(chinese|mandarin|cantonese)\b/ },
  { flag: '🇭🇺', re: /\b(hun|hungarian)\b/ },
  { flag: '🇨🇿', re: /\b(cze|czech)\b/ },
]

const MULTI_AUDIO = /\b(multi|multi audio|dual audio|dual)\b/
const MULTI_SUBS = /\bmulti ?-?subs?\b/
const ENGLISH_SUBS = /\b(eng ?-?subs?|e-?subs?)\b/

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
  'eztv', 'eztvx', 'tgx', 'torrentgalaxy', 'ettv', 'rartv', 'rarbg',
])

/**
 * Uploader and site tags that follow the release group, e.g.
 * "...H264-CAKES EZTV", "...x265-MiNX[TGx]" or "...HEVC-CMRG mkv EZTV".
 */
const SITE_SUFFIX =
  /(?:[\s.]*(?:\[[^\]]*\b(?:eztvx?|tgx|ettv|rartv|rarbg)\b[^\]]*\]|\b(?:eztvx?|tgx|ettv|rartv|rarbg|mkv|mp4)\b))+\s*$/i

/**
 * @typedef {Object} Release
 * @property {string} resolution e.g. "1080p", "SD", "CAM" or "Unknown".
 * @property {number} rank Higher is better; used to sort streams.
 * @property {string} [source] e.g. "BluRay", "WEB-DL", "REMUX".
 * @property {string} [codec] e.g. "H.265", "H.264", "AV1".
 * @property {string} [bitDepth] e.g. "10-bit".
 * @property {string[]} hdr e.g. ["DV", "HDR10"]; empty for SDR.
 * @property {string} [audio] e.g. "TrueHD Atmos", "DD+".
 * @property {string} [channels] e.g. "5.1".
 * @property {string[]} languages Flag emoji, plus "Multi" for multi-audio.
 * @property {string[]} subtitles Flag emoji or "Multi".
 * @property {string} [group] Release group such as FLUX or PSA.
 */

/**
 * Describes the technical details advertised in a torrent name.
 *
 * Release groups such as FLUX, PSA, MeGusta and TheCuteness are not sites;
 * they are the tags found at the end of a filename (e.g. `...-FLUX`). This
 * helper surfaces them along with resolution, source, codec and audio.
 *
 * @param {string} title
 * @param {string} [groupHint] Release group read from a truncated listing.
 * @returns {Release}
 */
export function describeRelease(title = '', groupHint) {
  const text = normalize(title)
  // "EngSubs" or "Multi-Subs" describe subtitles, not the audio track.
  const audioText = text.replace(MULTI_SUBS, ' ').replace(ENGLISH_SUBS, ' ')
  const languages = LANGUAGES.filter(({ re }) => re.test(audioText)).map(
    ({ flag }) => flag,
  )
  if (MULTI_AUDIO.test(audioText)) languages.push('Multi')

  return {
    ...detectResolution(text),
    source: firstMatch(text, SOURCES),
    codec: firstMatch(text, CODECS),
    bitDepth: firstMatch(text, BIT_DEPTHS),
    hdr: detectHdr(text),
    audio: detectAudio(text),
    channels: detectChannels(text),
    languages: [...new Set(languages)],
    subtitles: MULTI_SUBS.test(text)
      ? ['Multi']
      : ENGLISH_SUBS.test(text)
        ? ['🇺🇸']
        : [],
    group: detectGroup(title) ?? groupHint,
  }
}

/**
 * Lower-cases a name and turns separators into single spaces.
 *
 * @param {string} title
 * @returns {string}
 */
function normalize(title) {
  return String(title)
    .toLowerCase()
    .replace(/\s*\.{2,}\s*$/, '')
    .replace(/[._()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * @param {string} text Normalized name.
 * @returns {{ resolution: string, rank: number }}
 */
function detectResolution(text) {
  if (CAM.test(text)) return { resolution: 'CAM', rank: 0 }

  const match =
    RESOLUTIONS.find(({ re }) => re.test(text)) ??
    (UHD.test(text) ? RESOLUTIONS[0] : undefined)

  if (match) return { resolution: match.label, rank: match.rank }
  if (SD_HINT.test(text)) return { resolution: 'SD', rank: 2 }
  return { resolution: 'Unknown', rank: 1 }
}

/**
 * @param {string} text Normalized name.
 * @returns {string[]}
 */
function detectHdr(text) {
  const formats = []
  if (DOLBY_VISION.test(text)) formats.push('DV')
  const hdr = firstMatch(text, HDR_FORMATS)
  if (hdr) formats.push(hdr)
  return formats
}

/**
 * @param {string} text Normalized name.
 * @returns {string | undefined}
 */
function detectAudio(text) {
  const codec = firstMatch(text, AUDIOS)
  if (!ATMOS.test(text)) return codec
  return codec ? `${codec} Atmos` : 'Atmos'
}

/**
 * @param {string} text Normalized name.
 * @returns {string | undefined}
 */
function detectChannels(text) {
  const layout = CHANNELS.exec(text)
  if (layout && CHANNEL_LAYOUTS.has(`${layout[1]}.${layout[2]}`)) {
    return `${layout[1]}.${layout[2]}`
  }
  const count = /\b([268]ch)\b/.exec(text)?.[1]
  return count ? CHANNEL_COUNTS[count] : undefined
}

/**
 * @param {string} text
 * @param {{ label: string, re: RegExp }[]} patterns
 * @returns {string | undefined}
 */
function firstMatch(text, patterns) {
  return patterns.find(({ re }) => re.test(text))?.label
}

/**
 * @param {string} title
 * @returns {string | undefined}
 */
function detectGroup(title) {
  const cleaned = String(title)
    .replace(/\.(mkv|mp4|avi|mov|m4v|wmv)$/i, '')
    .replace(SITE_SUFFIX, '')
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
