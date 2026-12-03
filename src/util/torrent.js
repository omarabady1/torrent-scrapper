const SIZE_UNITS = {
  b: 1,
  kb: 1024,
  mb: 1024 ** 2,
  gb: 1024 ** 3,
  tb: 1024 ** 4,
}

/**
 * Parses a human readable size such as "1.4 GB" into bytes.
 *
 * @param {string} text
 * @returns {number | undefined}
 */
export function parseSize(text) {
  const match = /([\d.]+)\s*(tb|gb|mb|kb|b)/i.exec(String(text ?? ''))
  if (!match) return undefined
  return Math.round(Number(match[1]) * SIZE_UNITS[match[2].toLowerCase()])
}

/**
 * Formats a byte count for display in a stream title.
 *
 * @param {number | undefined} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Unknown size'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

/**
 * Extracts the BitTorrent info hash from a magnet link or a bare hash.
 *
 * @param {string} value
 * @returns {string | undefined}
 */
export function extractInfoHash(value = '') {
  const match = /urn:btih:([a-z0-9]{32,40})/i.exec(String(value))
  if (match) return match[1]
  if (/^[a-z0-9]{40}$/i.test(String(value))) return String(value)
  return undefined
}
