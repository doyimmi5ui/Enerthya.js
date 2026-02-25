// ✅ Only ws for WebSocket — zero discord.js
const WebSocket = require('ws')
const { EventEmitter } = require('events')

const GATEWAY_URL = 'wss://gateway.discord.gg/?v=10&encoding=json'

// Discord Gateway Opcodes
const OPCodes = {
  DISPATCH: 0,
  HEARTBEAT: 1,
  IDENTIFY: 2,
  PRESENCE_UPDATE: 3,
  VOICE_STATE_UPDATE: 4,
  RESUME: 6,
  RECONNECT: 7,
  REQUEST_GUILD_MEMBERS: 8,
  INVALID_SESSION: 9,
  HELLO: 10,
  HEARTBEAT_ACK: 11,
}

// Discord Gateway Intents
const Intents = {
  GUILDS: 1 << 0,
  GUILD_MEMBERS: 1 << 1,
  GUILD_MODERATION: 1 << 2,
  GUILD_EMOJIS: 1 << 3,
  GUILD_INTEGRATIONS: 1 << 4,
  GUILD_WEBHOOKS: 1 << 5,
  GUILD_INVITES: 1 << 6,
  GUILD_VOICE_STATES: 1 << 7,
  GUILD_PRESENCES: 1 << 8,
  GUILD_MESSAGES: 1 << 9,
  GUILD_MESSAGE_REACTIONS: 1 << 10,
  GUILD_MESSAGE_TYPING: 1 << 11,
  DIRECT_MESSAGES: 1 << 12,
  DIRECT_MESSAGE_REACTIONS: 1 << 13,
  DIRECT_MESSAGE_TYPING: 1 << 14,
  MESSAGE_CONTENT: 1 << 15,
  GUILD_SCHEDULED_EVENTS: 1 << 16,
  AUTO_MODERATION_CONFIGURATION: 1 << 20,
  AUTO_MODERATION_EXECUTION: 1 << 21,
}

const ALL_INTENTS = Object.values(Intents).reduce((a, b) => a | b, 0)

/**
 * @enerthya/core — Gateway
 * Connects to the Discord WebSocket Gateway from scratch.
 * Handles: heartbeat, identify, resume, reconnect, all events.
 * Zero discord.js — only the 'ws' package.
 */
class Gateway extends EventEmitter {
  constructor(token, options = {}) {
    super()
    this.token = token
    this.intents = options.intents ?? ALL_INTENTS
    this.ws = null

    // State
    this._heartbeatInterval = null
    this._heartbeatAcked = true
    this._sequence = null
    this._sessionId = null
    this._resumeUrl = null
    this._reconnecting = false
  }

  connect() {
    const url = this._resumeUrl || GATEWAY_URL
    this.ws = new WebSocket(url)

    this.ws.on('open', () => {
      this.emit('debug', '[Gateway] Connected to Discord WebSocket')
    })

    this.ws.on('message', (data) => {
      this._handleMessage(JSON.parse(data))
    })

    this.ws.on('close', (code, reason) => {
      this.emit('debug', `[Gateway] Closed: ${code} ${reason}`)
      this._cleanup()
      this._handleClose(code)
    })

    this.ws.on('error', (err) => {
      this.emit('error', err)
    })
  }

  disconnect() {
    this._cleanup()
    this.ws?.close(1000)
  }

  // ─── Send ────────────────────────────────────────────────

  send(op, data) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ op, d: data }))
    }
  }

  updatePresence(data) {
    this.send(OPCodes.PRESENCE_UPDATE, data)
  }

  // ─── Message Handler ─────────────────────────────────────

  _handleMessage(payload) {
    const { op, d, s, t } = payload

    // Update sequence
    if (s !== null && s !== undefined) this._sequence = s

    switch (op) {
      case OPCodes.HELLO:
        this._startHeartbeat(d.heartbeat_interval)
        this._reconnecting ? this._resume() : this._identify()
        break

      case OPCodes.HEARTBEAT_ACK:
        this._heartbeatAcked = true
        this.emit('debug', '[Gateway] Heartbeat ACK')
        break

      case OPCodes.HEARTBEAT:
        this._sendHeartbeat()
        break

      case OPCodes.RECONNECT:
        this.emit('debug', '[Gateway] Reconnect requested')
        this._reconnect()
        break

      case OPCodes.INVALID_SESSION:
        this.emit('debug', `[Gateway] Invalid session, resumable: ${d}`)
        setTimeout(() => {
          if (d) this._resume()
          else { this._sessionId = null; this._sequence = null; this._identify() }
        }, Math.random() * 4000 + 1000)
        break

      case OPCodes.DISPATCH:
        this._handleDispatch(t, d)
        break
    }
  }

  // ─── Dispatch Events ─────────────────────────────────────

  _handleDispatch(event, data) {
    // Store session info on READY
    if (event === 'READY') {
      this._sessionId = data.session_id
      this._resumeUrl = data.resume_gateway_url + '/?v=10&encoding=json'
      this._reconnecting = false
      this.emit('debug', `[Gateway] Ready! Session: ${this._sessionId}`)
    }

    // Emit raw event name (e.g. 'MESSAGE_CREATE')
    this.emit(event, data)

    // Also emit camelCase alias for convenience
    const camel = this._toCamel(event)
    if (camel !== event) this.emit(camel, data)
  }

  // ─── Heartbeat ───────────────────────────────────────────

  _startHeartbeat(interval) {
    this._heartbeatInterval = setInterval(() => {
      if (!this._heartbeatAcked) {
        this.emit('debug', '[Gateway] Heartbeat not ACKed — reconnecting')
        this._reconnect()
        return
      }
      this._heartbeatAcked = false
      this._sendHeartbeat()
    }, interval)

    // Send first heartbeat immediately
    this._sendHeartbeat()
  }

  _sendHeartbeat() {
    this.send(OPCodes.HEARTBEAT, this._sequence)
    this.emit('debug', `[Gateway] Heartbeat sent (seq: ${this._sequence})`)
  }

  // ─── Identify / Resume ───────────────────────────────────

  _identify() {
    this.send(OPCodes.IDENTIFY, {
      token: this.token,
      intents: this.intents,
      properties: {
        os: process.platform,
        browser: 'Enerthya',
        device: 'Enerthya',
      },
    })
  }

  _resume() {
    this.send(OPCodes.RESUME, {
      token: this.token,
      session_id: this._sessionId,
      seq: this._sequence,
    })
  }

  // ─── Reconnect ───────────────────────────────────────────

  _reconnect() {
    this._cleanup()
    this._reconnecting = true
    setTimeout(() => this.connect(), 2000)
  }

  _handleClose(code) {
    // Non-recoverable codes
    const fatal = [4004, 4010, 4011, 4012, 4013, 4014]
    if (fatal.includes(code)) {
      this.emit('error', new Error(`[Gateway] Fatal close code: ${code}`))
      return
    }
    this._reconnect()
  }

  _cleanup() {
    if (this._heartbeatInterval) {
      clearInterval(this._heartbeatInterval)
      this._heartbeatInterval = null
    }
    this._heartbeatAcked = true
  }

  // ─── Utils ───────────────────────────────────────────────

  _toCamel(str) {
    return str.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase())
  }
}

module.exports = { Gateway, Intents, OPCodes }
