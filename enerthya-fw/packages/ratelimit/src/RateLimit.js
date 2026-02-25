/**
 * @enerthya/ratelimit
 * Per-user, per-guild, or per-command rate limiting. Zero dependencies.
 *
 * @example
 * const { RateLimit } = require('@enerthya/ratelimit')
 *
 * const limiter = new RateLimit({ max: 5, window: '10s' })
 *
 * if (limiter.isLimited(userId)) {
 *   return interaction.reply(`⏳ Wait ${limiter.timeLeft(userId)}s!`)
 * }
 * limiter.hit(userId)
 */
class RateLimit {
  constructor(options = {}) {
    this.max = options.max || 5
    this.window = this._parse(options.window || '10s')
    this._buckets = new Map()
  }

  hit(key) {
    if (this.isLimited(key)) return false
    this._getBucket(key).hits++
    return true
  }

  isLimited(key) {
    return this._getBucket(key).hits >= this.max
  }

  remaining(key) {
    return Math.max(0, this.max - this._getBucket(key).hits)
  }

  timeLeft(key) {
    const left = this._getBucket(key).resetAt - Date.now()
    return left > 0 ? parseFloat((left / 1000).toFixed(1)) : 0
  }

  reset(key) { this._buckets.delete(key) }
  resetAll() { this._buckets.clear() }

  _getBucket(key) {
    const now = Date.now()
    if (!this._buckets.has(key) || this._buckets.get(key).resetAt <= now) {
      this._buckets.set(key, { hits: 0, resetAt: now + this.window })
    }
    return this._buckets.get(key)
  }

  _parse(str) {
    if (typeof str === 'number') return str
    const units = { s: 1000, m: 60000, h: 3600000, d: 86400000 }
    const match = str.match(/^(\d+)(s|m|h|d)$/)
    if (!match) throw new Error(`Invalid window: "${str}". Use e.g. '10s', '5m', '1h'`)
    return parseInt(match[1]) * units[match[2]]
  }
}

module.exports = { RateLimit }
