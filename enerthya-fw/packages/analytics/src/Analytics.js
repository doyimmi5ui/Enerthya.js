/**
 * @enerthya/analytics
 * Track command usage, user activity and guild stats — in memory.
 *
 * @example
 * const { Analytics } = require('@enerthya/analytics')
 * const analytics = new Analytics()
 *
 * analytics.track('ping', userId, guildId)
 * analytics.topCommands(5)
 * analytics.summary()
 */
class Analytics {
  constructor(options = {}) {
    this._commands = new Map()
    this._users = new Map()
    this._guilds = new Map()
    this._events = []
    this._maxEvents = options.maxEvents || 1000
  }

  track(command, userId, guildId = null) {
    if (!this._commands.has(command)) {
      this._commands.set(command, { count: 0, users: new Set(), guilds: new Set() })
    }
    const cmd = this._commands.get(command)
    cmd.count++
    cmd.users.add(userId)
    if (guildId) cmd.guilds.add(guildId)

    if (!this._users.has(userId)) this._users.set(userId, { count: 0, commands: new Map() })
    const user = this._users.get(userId)
    user.count++
    user.commands.set(command, (user.commands.get(command) || 0) + 1)

    if (guildId) {
      if (!this._guilds.has(guildId)) this._guilds.set(guildId, { count: 0, commands: new Map() })
      const guild = this._guilds.get(guildId)
      guild.count++
      guild.commands.set(command, (guild.commands.get(command) || 0) + 1)
    }

    this._events.push({ command, userId, guildId, timestamp: Date.now() })
    if (this._events.length > this._maxEvents) this._events.shift()

    return this
  }

  commandStats(command) {
    const data = this._commands.get(command)
    if (!data) return null
    return { command, totalUses: data.count, uniqueUsers: data.users.size, uniqueGuilds: data.guilds.size }
  }

  topCommands(n = 10) {
    return [...this._commands.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, n)
      .map(([name, data]) => ({ command: name, uses: data.count }))
  }

  userStats(userId) {
    const data = this._users.get(userId)
    if (!data) return null
    return {
      userId,
      totalCommands: data.count,
      topCommand: [...data.commands.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null,
      commandBreakdown: Object.fromEntries(data.commands),
    }
  }

  guildStats(guildId) {
    const data = this._guilds.get(guildId)
    if (!data) return null
    return {
      guildId,
      totalCommands: data.count,
      topCommand: [...data.commands.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null,
      commandBreakdown: Object.fromEntries(data.commands),
    }
  }

  recentUsage(minutes = 60) {
    const since = Date.now() - minutes * 60000
    return this._events.filter(e => e.timestamp >= since).length
  }

  summary() {
    return {
      totalCommands: [...this._commands.values()].reduce((a, b) => a + b.count, 0),
      uniqueCommands: this._commands.size,
      uniqueUsers: this._users.size,
      uniqueGuilds: this._guilds.size,
      topCommand: this.topCommands(1)[0] || null,
    }
  }

  reset() {
    this._commands.clear()
    this._users.clear()
    this._guilds.clear()
    this._events = []
  }
}

module.exports = { Analytics }
