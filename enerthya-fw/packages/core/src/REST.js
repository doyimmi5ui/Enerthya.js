// ✅ Only native Node.js — zero external deps
const https = require('https')

const BASE_URL = 'discord.com'
const API_PATH = '/api/v10'

/**
 * @enerthya/core — REST
 * Calls Discord REST API using native Node.js https.
 * No @discordjs/rest, no axios, no fetch — pure Node.js.
 */
class REST {
  constructor(token) {
    this.token = token
  }

  // ─── Core HTTP ───────────────────────────────────────────

  request(method, path, body = null) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null

      const options = {
        hostname: BASE_URL,
        path: `${API_PATH}${path}`,
        method,
        headers: {
          'Authorization': `Bot ${this.token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'Enerthya (https://github.com/enerthya, 1.0.0)',
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      }

      const req = https.request(options, (res) => {
        let raw = ''
        res.on('data', chunk => raw += chunk)
        res.on('end', () => {
          if (!raw) return resolve(null)
          try {
            const parsed = JSON.parse(raw)
            if (res.statusCode >= 400) return reject(new RESTError(res.statusCode, parsed))
            resolve(parsed)
          } catch {
            resolve(raw)
          }
        })
      })

      req.on('error', reject)
      if (data) req.write(data)
      req.end()
    })
  }

  get(path) { return this.request('GET', path) }
  post(path, body) { return this.request('POST', path, body) }
  patch(path, body) { return this.request('PATCH', path, body) }
  put(path, body) { return this.request('PUT', path, body) }
  delete(path) { return this.request('DELETE', path) }

  // ─── Messages ────────────────────────────────────────────

  sendMessage(channelId, data) {
    return this.post(`/channels/${channelId}/messages`, data)
  }

  editMessage(channelId, messageId, data) {
    return this.patch(`/channels/${channelId}/messages/${messageId}`, data)
  }

  deleteMessage(channelId, messageId) {
    return this.delete(`/channels/${channelId}/messages/${messageId}`)
  }

  bulkDeleteMessages(channelId, messageIds) {
    return this.post(`/channels/${channelId}/messages/bulk-delete`, { messages: messageIds })
  }

  pinMessage(channelId, messageId) {
    return this.put(`/channels/${channelId}/pins/${messageId}`)
  }

  // ─── Interactions ────────────────────────────────────────

  replyInteraction(interactionId, token, data) {
    return this.post(`/interactions/${interactionId}/${token}/callback`, { type: 4, data })
  }

  deferInteraction(interactionId, token, ephemeral = false) {
    return this.post(`/interactions/${interactionId}/${token}/callback`, {
      type: 5,
      data: { flags: ephemeral ? 64 : 0 },
    })
  }

  editInteractionReply(appId, token, data) {
    return this.patch(`/webhooks/${appId}/${token}/messages/@original`, data)
  }

  followUpInteraction(appId, token, data) {
    return this.post(`/webhooks/${appId}/${token}`, data)
  }

  deleteInteractionReply(appId, token) {
    return this.delete(`/webhooks/${appId}/${token}/messages/@original`)
  }

  // ─── Channels ────────────────────────────────────────────

  getChannel(channelId) { return this.get(`/channels/${channelId}`) }
  createChannel(guildId, data) { return this.post(`/guilds/${guildId}/channels`, data) }
  editChannel(channelId, data) { return this.patch(`/channels/${channelId}`, data) }
  deleteChannel(channelId) { return this.delete(`/channels/${channelId}`) }
  getMessages(channelId, limit = 50) { return this.get(`/channels/${channelId}/messages?limit=${limit}`) }

  // ─── Members ─────────────────────────────────────────────

  getMember(guildId, userId) { return this.get(`/guilds/${guildId}/members/${userId}`) }
  getMembers(guildId, limit = 100) { return this.get(`/guilds/${guildId}/members?limit=${limit}`) }
  kickMember(guildId, userId) { return this.delete(`/guilds/${guildId}/members/${userId}`) }
  banMember(guildId, userId, data = {}) { return this.put(`/guilds/${guildId}/bans/${userId}`, data) }
  unbanMember(guildId, userId) { return this.delete(`/guilds/${guildId}/bans/${userId}`) }
  addRole(guildId, userId, roleId) { return this.put(`/guilds/${guildId}/members/${userId}/roles/${roleId}`) }
  removeRole(guildId, userId, roleId) { return this.delete(`/guilds/${guildId}/members/${userId}/roles/${roleId}`) }
  editMember(guildId, userId, data) { return this.patch(`/guilds/${guildId}/members/${userId}`, data) }
  timeoutMember(guildId, userId, until) { return this.editMember(guildId, userId, { communication_disabled_until: until }) }

  // ─── Guilds ──────────────────────────────────────────────

  getGuild(guildId) { return this.get(`/guilds/${guildId}`) }
  getGuildRoles(guildId) { return this.get(`/guilds/${guildId}/roles`) }
  createRole(guildId, data) { return this.post(`/guilds/${guildId}/roles`, data) }
  deleteRole(guildId, roleId) { return this.delete(`/guilds/${guildId}/roles/${roleId}`) }
  getGuildBans(guildId) { return this.get(`/guilds/${guildId}/bans`) }
  getGuildChannels(guildId) { return this.get(`/guilds/${guildId}/channels`) }
  getGuildEmojis(guildId) { return this.get(`/guilds/${guildId}/emojis`) }
  getAuditLog(guildId, limit = 50) { return this.get(`/guilds/${guildId}/audit-logs?limit=${limit}`) }

  // ─── Reactions ───────────────────────────────────────────

  addReaction(channelId, messageId, emoji) {
    return this.put(`/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`)
  }

  removeReaction(channelId, messageId, emoji) {
    return this.delete(`/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`)
  }

  // ─── Slash Commands ──────────────────────────────────────

  registerCommands(appId, commands, guildId = null) {
    if (guildId) return this.put(`/applications/${appId}/guilds/${guildId}/commands`, commands)
    return this.put(`/applications/${appId}/commands`, commands)
  }

  getCommands(appId, guildId = null) {
    if (guildId) return this.get(`/applications/${appId}/guilds/${guildId}/commands`)
    return this.get(`/applications/${appId}/commands`)
  }

  // ─── User ────────────────────────────────────────────────

  getCurrentUser() { return this.get('/users/@me') }
  getUser(userId) { return this.get(`/users/${userId}`) }
}

class RESTError extends Error {
  constructor(status, body) {
    super(`Discord API Error ${status}: ${body?.message || JSON.stringify(body)}`)
    this.status = status
    this.body = body
  }
}

module.exports = { REST, RESTError }
