# Enerthya Framework

> Discord framework built **100% from scratch**.
> No discord.js. No @discordjs/rest. No discord-api-types.
> Only `ws` for WebSocket — everything else is pure Node.js.

## How it works

```
Discord Gateway (WebSocket) ←→ @enerthya/core (ws only)
Discord REST API            ←→ @enerthya/core (native https)
Embeds/Buttons/Selects      ←→ @enerthya/components (zero deps)
Wizard/Flow/Feedback        ←→ uses @enerthya/core + @enerthya/components
Scheduler/Analytics/i18n    ←→ zero dependencies
```

## Packages

| Package | Deps | What it does |
|---|---|---|
| `@enerthya/core` | `ws` only | Gateway + REST + all Discord events |
| `@enerthya/components` | zero | Embed, Button, Select, Modal builders |
| `@enerthya/wizard` | `@enerthya/components` | Multi-step interaction flows |
| `@enerthya/flow` | zero | Text-based conversation flows |
| `@enerthya/scheduler` | zero | Cron-like job scheduling |
| `@enerthya/analytics` | zero | Command usage tracking |
| `@enerthya/i18n` | zero | Internationalization |
| `@enerthya/feedback` | `@enerthya/components` | Star ratings + comments |
| `@enerthya/ratelimit` | zero | Per-user/guild rate limiting |

## Quick Start

```js
const { Client } = require('@enerthya/core')
const { Embed } = require('@enerthya/components')
const { Wizard } = require('@enerthya/wizard')

const client = new Client({ token: 'TOKEN' })

client.on('ready', (data) => {
  console.log(`Logged in as ${data.user.username}!`)
})

client.on('interactionCreate', async (interaction) => {
  if (interaction.data?.name === 'setup') {
    new Wizard(client, interaction)
      .step('name', { ask: 'Channel name?', type: 'text' })
      .step('type', { ask: 'Type?', type: 'select', options: ['Text', 'Voice'] })
      .step('confirm', { ask: 'Confirm?', type: 'confirm' })
      .onComplete(async (answers) => {
        const embed = new Embed()
          .setTitle('✅ Done!')
          .setDescription(`Created **${answers.name}**`)
          .setColor(0x57f287)
          .toJSON()
        await interaction.editReply({ embeds: [embed], components: [] })
      })
      .start()
  }
})

client.start()
```

## All Events

```js
// Gateway
client.on('ready', (data) => {})
client.on('resumed', (data) => {})

// Guilds
client.on('guildCreate', (guild) => {})
client.on('guildUpdate', (guild) => {})
client.on('guildDelete', (guild) => {})

// Members
client.on('guildMemberAdd', (member) => {})
client.on('guildMemberUpdate', (member) => {})
client.on('guildMemberRemove', (member) => {})

// Channels
client.on('channelCreate', (channel) => {})
client.on('channelUpdate', (channel) => {})
client.on('channelDelete', (channel) => {})

// Messages
client.on('messageCreate', (message) => {})
client.on('messageUpdate', (message) => {})
client.on('messageDelete', (message) => {})

// Reactions
client.on('reactionAdd', (reaction) => {})
client.on('reactionRemove', (reaction) => {})

// Interactions
client.on('interactionCreate', (interaction) => {})

// Bans
client.on('guildBanAdd', (data) => {})
client.on('guildBanRemove', (data) => {})

// Roles
client.on('roleCreate', (role) => {})
client.on('roleUpdate', (role) => {})
client.on('roleDelete', (role) => {})

// Voice
client.on('voiceStateUpdate', (state) => {})

// And many more...
```

## License
MIT — Made with ❤️ by Enerthya
