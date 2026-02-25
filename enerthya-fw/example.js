// ✅ 100% Enerthya — zero discord.js
const { Client } = require('@enerthya/core')
const { Embed, Button, Row } = require('@enerthya/components')
const { Wizard } = require('@enerthya/wizard')
const { Flow } = require('@enerthya/flow')
const { Scheduler } = require('@enerthya/scheduler')
const { Analytics } = require('@enerthya/analytics')
const { RateLimit } = require('@enerthya/ratelimit')
const { Feedback } = require('@enerthya/feedback')
const { I18n } = require('@enerthya/i18n')

const client = new Client({ token: process.env.TOKEN })
const analytics = new Analytics()
const limiter = new RateLimit({ max: 5, window: '10s' })
const i18n = new I18n({ defaultLocale: 'en', localesPath: './locales' })

// ─── Ready ────────────────────────────────────────────────
client.on('ready', async (data) => {
  console.log(`✅ Logged in as ${data.user.username}`)
  await i18n.load()
  client.setActivity('Powered by @enerthya/core', 0)
})

// ─── Message Commands ────────────────────────────────────
client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return

  if (msg.content === '!setup') {
    // Flow — text conversation, no discord.js
    new Flow(client, msg)
      .ask('name', 'What is your name?')
      .ask('age', 'How old are you?', {
        validate: v => !isNaN(v) && Number(v) > 0,
        errorMessage: '❌ Enter a valid age!',
        transform: Number,
      })
      .onComplete(({ name, age }) => {
        client.rest.sendMessage(msg.channel_id, {
          content: `Hello **${name}**, you are **${age}** years old!`,
        })
      })
      .start()
  }
})

// ─── Slash Commands / Interactions ───────────────────────
client.on('interactionCreate', async (interaction) => {
  const commandName = interaction.data?.name
  if (!commandName) return

  // Rate limit check
  const userId = interaction.member?.user?.id || interaction.user?.id
  if (limiter.isLimited(userId)) {
    return interaction.reply({
      content: `⏳ Slow down! Wait ${limiter.timeLeft(userId)}s.`,
      flags: 64,
    })
  }
  limiter.hit(userId)

  // Track analytics
  analytics.track(commandName, userId, interaction.guild_id)

  // /setup command — Wizard, no discord.js
  if (commandName === 'setup') {
    new Wizard(client, interaction)
      .step('channelName', { ask: 'What is the channel name?', type: 'text' })
      .step('channelType', {
        ask: 'What type of channel?',
        type: 'select',
        options: ['Text', 'Voice', 'Forum'],
      })
      .step('confirm', { ask: 'Confirm creation?', type: 'confirm' })
      .onComplete(async (answers) => {
        const embed = new Embed()
          .setTitle('✅ Channel Created!')
          .setDescription(`**${answers.channelName}** (${answers.channelType})`)
          .setColor(0x57f287)
          .setTimestamp()
          .toJSON()

        await interaction.editReply({ embeds: [embed], components: [] })
      })
      .onCancel(() => interaction.editReply({ content: '❌ Cancelled.', components: [] }))
      .onTimeout(() => interaction.editReply({ content: '⏰ Timed out.', components: [] }))
      .start()
  }

  // /feedback command
  if (commandName === 'feedback') {
    new Feedback(client, interaction, { title: 'Rate your experience!', allowComment: true })
      .onSubmit(({ rating, comment, userId }) => {
        console.log(`User ${userId} rated ${rating}/5: ${comment}`)
      })
      .send()
  }

  // /stats command — Analytics, no discord.js
  if (commandName === 'stats') {
    const summary = analytics.summary()
    const embed = new Embed()
      .setTitle('📊 Bot Stats')
      .addField('Total Commands', String(summary.totalCommands))
      .addField('Unique Users', String(summary.uniqueUsers))
      .addField('Top Command', summary.topCommand?.command || 'none', true)
      .setColor(0x5865f2)
      .toJSON()

    await interaction.reply({ embeds: [embed] })
  }
})

// ─── Scheduler — zero deps ────────────────────────────────
const scheduler = new Scheduler(client)

scheduler
  .every('1h', 'cleanup', async (client) => {
    console.log('[Scheduler] Hourly cleanup...')
  })
  .daily('09:00', 'morning', async (client) => {
    // client.rest.sendMessage('CHANNEL_ID', { content: 'Good morning! ☀️' })
  })
  .start()

// ─── Member events ────────────────────────────────────────
client.on('guildMemberAdd', async (member) => {
  const locale = i18n.getGuildLocale(member.guild_id)
  const t = i18n.for(locale)
  // client.rest.sendMessage('WELCOME_CHANNEL', { content: t('welcome', { user: `<@${member.user.id}>` }) })
})

client.on('guildBanAdd', (data) => {
  console.log(`User ${data.user.id} was banned from guild ${data.guild_id}`)
})

// ─── Start ────────────────────────────────────────────────
client.start()
