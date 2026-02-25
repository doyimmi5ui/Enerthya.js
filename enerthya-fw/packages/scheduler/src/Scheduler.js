/**
 * @enerthya/scheduler
 * Cron-like job scheduling for Discord.js bots. Zero dependencies.
 *
 * @example
 * const { Scheduler } = require('@enerthya/scheduler')
 *
 * const scheduler = new Scheduler(client)
 *
 * scheduler
 *   .every('1h', 'cleanup', async (client) => { ... })
 *   .daily('09:00', 'morning', async (client) => { ... })
 *   .once('5m', 'startup', async (client) => { ... })
 *   .start()
 */
class Scheduler {
  constructor(client) {
    this.client = client
    this.jobs = new Map()
    this._timers = new Map()
  }

  every(interval, name, fn) {
    this.jobs.set(name, { type: 'interval', ms: this._parse(interval), fn, name })
    return this
  }

  daily(time, name, fn) {
    this.jobs.set(name, { type: 'daily', time, fn, name })
    return this
  }

  once(delay, name, fn) {
    this.jobs.set(name, { type: 'once', ms: this._parse(delay), fn, name })
    return this
  }

  start() {
    for (const job of this.jobs.values()) this._startJob(job)
    console.log(`[Scheduler] Started ${this.jobs.size} job(s).`)
    return this
  }

  stop() {
    for (const timer of this._timers.values()) {
      clearInterval(timer)
      clearTimeout(timer)
    }
    this._timers.clear()
  }

  cancel(name) {
    const timer = this._timers.get(name)
    if (timer) { clearInterval(timer); clearTimeout(timer); this._timers.delete(name) }
    this.jobs.delete(name)
  }

  list() {
    return [...this.jobs.keys()]
  }

  _startJob(job) {
    const run = async () => {
      try { await job.fn(this.client) } catch (e) { console.error(`[Scheduler] Job "${job.name}" error:`, e) }
    }

    if (job.type === 'interval') {
      this._timers.set(job.name, setInterval(run, job.ms))
    }

    if (job.type === 'once') {
      this._timers.set(job.name, setTimeout(async () => {
        await run()
        this.jobs.delete(job.name)
        this._timers.delete(job.name)
      }, job.ms))
    }

    if (job.type === 'daily') {
      const tick = () => {
        const [h, m] = job.time.split(':').map(Number)
        const now = new Date()
        const next = new Date()
        next.setHours(h, m, 0, 0)
        if (next <= now) next.setDate(next.getDate() + 1)
        this._timers.set(job.name, setTimeout(async () => { await run(); tick() }, next - now))
      }
      tick()
    }
  }

  _parse(str) {
    if (typeof str === 'number') return str
    const units = { s: 1000, m: 60000, h: 3600000, d: 86400000 }
    const match = str.match(/^(\d+)(s|m|h|d)$/)
    if (!match) throw new Error(`Invalid interval: "${str}". Use e.g. '30s', '5m', '2h', '1d'`)
    return parseInt(match[1]) * units[match[2]]
  }
}

module.exports = { Scheduler }
