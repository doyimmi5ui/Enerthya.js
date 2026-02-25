const { EventEmitter } = require('events')
const { REST } = require('./REST')
const { Gateway, Intents } = require('./Gateway')

/**
 * @enerthya/core — Client
 * The main Discord client. Ties REST + Gateway together.
 * Zero discord.js dependency.
 *
 * @example
 * const { Client } = require('@enerthya/core')
 *
 * const client = new Client({ token: 'TOKEN' })
 *
 * client.on('ready', (data) => console.log(`Logged in as ${data.user.username}`))
 * client.on('messageCreate', (msg) => { if (msg.content === '!ping') client.rest.sendMessage(msg.channel_id, { content: 'Pong!' }) })
 * client.on('interactionCreate', (interaction) => { ... })
 *
 * client.start()
 */
class Client extends EventEmitter {
  constructor(options = {}) {
    super()

    if (!options.token) throw new Error('[Client] Token is required!')

    this.token = options.token
    this.intents = options.intents ?? (Intents.GUILDS | Intents.GUILD_MESSAGES | Intents.GUILD_MEMBERS | Intents.MESSAGE_CONTENT | Intents.GUILD_MODERATION)

    // REST client — native https
    this.rest = new REST(this.token)

    // Gateway — ws only
    this.gateway = new Gateway(this.token, { intents: this.intents })

    // Cache
    this.guilds = new Map()
    this.channels = new Map()
    this.users = new Map()
    this.user = null

    this._bindGatewayEvents()
  }

  // ─── Lifecycle ───────────────────────────────────────────

  async start() {
    this.gateway.connect()
  }

  destroy() {
    this.gateway.disconnect()
  }

  // ─── Presence ────────────────────────────────────────────

  setPresence({ status = 'online', activity = null } = {}) {
    this.gateway.updatePresence({
      since: null,
      activities: activity ? [activity] : [],
      status,
      afk: false,
    })
  }

  setActivity(name, type = 0) {
    this.setPresence({ activity: { name, type } })
  }

  // ─── Gateway Event Binding ───────────────────────────────

  _bindGatewayEvents() {
    // Forward all gateway events to Client
    this.gateway.on('debug', (msg) => this.emit('debug', msg))
    this.gateway.on('error', (err) => this.emit('error', err))

    // ── Core ──
    this.gateway.on('READY', (data) => {
      this.user = data.user
      this.emit('ready', data)
    })

    this.gateway.on('RESUMED', (data) => {
      this.emit('resumed', data)
    })

    // ── Guilds ──
    this.gateway.on('GUILD_CREATE', (data) => {
      this.guilds.set(data.id, data)
      data.channels?.forEach(ch => this.channels.set(ch.id, ch))
      this.emit('guildCreate', data)
    })

    this.gateway.on('GUILD_UPDATE', (data) => {
      this.guilds.set(data.id, { ...this.guilds.get(data.id), ...data })
      this.emit('guildUpdate', data)
    })

    this.gateway.on('GUILD_DELETE', (data) => {
      this.guilds.delete(data.id)
      this.emit('guildDelete', data)
    })

    this.gateway.on('GUILD_AVAILABLE', (data) => this.emit('guildAvailable', data))
    this.gateway.on('GUILD_UNAVAILABLE', (data) => this.emit('guildUnavailable', data))

    // ── Members ──
    this.gateway.on('GUILD_MEMBER_ADD', (data) => this.emit('guildMemberAdd', data))
    this.gateway.on('GUILD_MEMBER_UPDATE', (data) => this.emit('guildMemberUpdate', data))
    this.gateway.on('GUILD_MEMBER_REMOVE', (data) => this.emit('guildMemberRemove', data))
    this.gateway.on('GUILD_MEMBERS_CHUNK', (data) => this.emit('guildMembersChunk', data))

    // ── Roles ──
    this.gateway.on('GUILD_ROLE_CREATE', (data) => this.emit('roleCreate', data))
    this.gateway.on('GUILD_ROLE_UPDATE', (data) => this.emit('roleUpdate', data))
    this.gateway.on('GUILD_ROLE_DELETE', (data) => this.emit('roleDelete', data))

    // ── Channels ──
    this.gateway.on('CHANNEL_CREATE', (data) => {
      this.channels.set(data.id, data)
      this.emit('channelCreate', data)
    })

    this.gateway.on('CHANNEL_UPDATE', (data) => {
      this.channels.set(data.id, { ...this.channels.get(data.id), ...data })
      this.emit('channelUpdate', data)
    })

    this.gateway.on('CHANNEL_DELETE', (data) => {
      this.channels.delete(data.id)
      this.emit('channelDelete', data)
    })

    this.gateway.on('CHANNEL_PINS_UPDATE', (data) => this.emit('channelPinsUpdate', data))
    this.gateway.on('THREAD_CREATE', (data) => this.emit('threadCreate', data))
    this.gateway.on('THREAD_UPDATE', (data) => this.emit('threadUpdate', data))
    this.gateway.on('THREAD_DELETE', (data) => this.emit('threadDelete', data))
    this.gateway.on('THREAD_LIST_SYNC', (data) => this.emit('threadListSync', data))

    // ── Messages ──
    this.gateway.on('MESSAGE_CREATE', (data) => this.emit('messageCreate', data))
    this.gateway.on('MESSAGE_UPDATE', (data) => this.emit('messageUpdate', data))
    this.gateway.on('MESSAGE_DELETE', (data) => this.emit('messageDelete', data))
    this.gateway.on('MESSAGE_DELETE_BULK', (data) => this.emit('messageDeleteBulk', data))

    // ── Reactions ──
    this.gateway.on('MESSAGE_REACTION_ADD', (data) => this.emit('reactionAdd', data))
    this.gateway.on('MESSAGE_REACTION_REMOVE', (data) => this.emit('reactionRemove', data))
    this.gateway.on('MESSAGE_REACTION_REMOVE_ALL', (data) => this.emit('reactionRemoveAll', data))
    this.gateway.on('MESSAGE_REACTION_REMOVE_EMOJI', (data) => this.emit('reactionRemoveEmoji', data))

    // ── Interactions ──
    this.gateway.on('INTERACTION_CREATE', (data) => {
      // Attach helpers to interaction object
      data.reply = (body) => this.rest.replyInteraction(data.id, data.token, body)
      data.defer = (ephemeral) => this.rest.deferInteraction(data.id, data.token, ephemeral)
      data.editReply = (body) => this.rest.editInteractionReply(data.application_id, data.token, body)
      data.followUp = (body) => this.rest.followUpInteraction(data.application_id, data.token, body)
      this.emit('interactionCreate', data)
    })

    // ── Voice ──
    this.gateway.on('VOICE_STATE_UPDATE', (data) => this.emit('voiceStateUpdate', data))
    this.gateway.on('VOICE_SERVER_UPDATE', (data) => this.emit('voiceServerUpdate', data))

    // ── Presence ──
    this.gateway.on('PRESENCE_UPDATE', (data) => this.emit('presenceUpdate', data))
    this.gateway.on('TYPING_START', (data) => this.emit('typingStart', data))
    this.gateway.on('USER_UPDATE', (data) => {
      this.users.set(data.id, data)
      this.emit('userUpdate', data)
    })

    // ── Bans ──
    this.gateway.on('GUILD_BAN_ADD', (data) => this.emit('guildBanAdd', data))
    this.gateway.on('GUILD_BAN_REMOVE', (data) => this.emit('guildBanRemove', data))

    // ── Invites ──
    this.gateway.on('INVITE_CREATE', (data) => this.emit('inviteCreate', data))
    this.gateway.on('INVITE_DELETE', (data) => this.emit('inviteDelete', data))

    // ── Webhooks ──
    this.gateway.on('WEBHOOKS_UPDATE', (data) => this.emit('webhooksUpdate', data))

    // ── Emojis ──
    this.gateway.on('GUILD_EMOJIS_UPDATE', (data) => this.emit('emojisUpdate', data))
    this.gateway.on('GUILD_STICKERS_UPDATE', (data) => this.emit('stickersUpdate', data))

    // ── Integrations ──
    this.gateway.on('GUILD_INTEGRATIONS_UPDATE', (data) => this.emit('integrationsUpdate', data))
    this.gateway.on('INTEGRATION_CREATE', (data) => this.emit('integrationCreate', data))
    this.gateway.on('INTEGRATION_UPDATE', (data) => this.emit('integrationUpdate', data))
    this.gateway.on('INTEGRATION_DELETE', (data) => this.emit('integrationDelete', data))

    // ── Scheduled Events ──
    this.gateway.on('GUILD_SCHEDULED_EVENT_CREATE', (data) => this.emit('scheduledEventCreate', data))
    this.gateway.on('GUILD_SCHEDULED_EVENT_UPDATE', (data) => this.emit('scheduledEventUpdate', data))
    this.gateway.on('GUILD_SCHEDULED_EVENT_DELETE', (data) => this.emit('scheduledEventDelete', data))
    this.gateway.on('GUILD_SCHEDULED_EVENT_USER_ADD', (data) => this.emit('scheduledEventUserAdd', data))
    this.gateway.on('GUILD_SCHEDULED_EVENT_USER_REMOVE', (data) => this.emit('scheduledEventUserRemove', data))

    // ── Stage Instances ──
    this.gateway.on('STAGE_INSTANCE_CREATE', (data) => this.emit('stageInstanceCreate', data))
    this.gateway.on('STAGE_INSTANCE_UPDATE', (data) => this.emit('stageInstanceUpdate', data))
    this.gateway.on('STAGE_INSTANCE_DELETE', (data) => this.emit('stageInstanceDelete', data))

    // ── Auto Moderation ──
    this.gateway.on('AUTO_MODERATION_RULE_CREATE', (data) => this.emit('autoModRuleCreate', data))
    this.gateway.on('AUTO_MODERATION_RULE_UPDATE', (data) => this.emit('autoModRuleUpdate', data))
    this.gateway.on('AUTO_MODERATION_RULE_DELETE', (data) => this.emit('autoModRuleDelete', data))
    this.gateway.on('AUTO_MODERATION_ACTION_EXECUTION', (data) => this.emit('autoModActionExecution', data))

    // ── Audit Log ──
    this.gateway.on('GUILD_AUDIT_LOG_ENTRY_CREATE', (data) => this.emit('auditLogEntryCreate', data))
  }
}

module.exports = { Client }
