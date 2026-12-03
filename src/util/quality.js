const CAM_PATTERN = /\b(hdcam|camrip|cam|hdts|telesync|telecine|ts)\b/i

/**
 * Explicit resolutions are checked before the UHD fallback so that a
 * "1080p UHD BluRay" downscale is not ranked as a 2160p release.
 */
const RESOLUTION_PATTERNS = [
  { label: '2160p', rank: 5, re: /\b2160p\b/i },
  { label: '1080p', rank: 4, re: /\b1080p\b/i },
  { label: '720p', rank: 3, re: /\b720p\b/i },
  { label: '480p', rank: 2, re: /\b480p\b/i },
]

const UHD_PATTERN = /\b(4k|uhd)\b/i

/**
 * Detects the video quality advertised in a torrent name.
 *
 * @param {string} title
 * @returns {{ label: string, rank: number }}
 */
export function detectQuality(title = '') {
  if (CAM_PATTERN.test(title)) return { label: 'CAM', rank: 0 }

  for (const pattern of RESOLUTION_PATTERNS) {
    if (pattern.re.test(title)) {
      return { label: pattern.label, rank: pattern.rank }
    }
  }

  if (UHD_PATTERN.test(title)) return { label: '2160p', rank: 5 }

  return { label: 'SD', rank: 1 }
}
