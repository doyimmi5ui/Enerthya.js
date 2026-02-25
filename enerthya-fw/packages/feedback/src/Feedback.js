// ✅ @enerthya/components — nossos próprios builders
// ❌ discord.js — nunca
const { Button, Row, Modal, TextInput } = require('@enerthya/components')

/**
 * @enerthya/feedback
 * Star ratings + comments. Uses @enerthya/components raw JSON.
 * No discord.js.
 */
class Feedback {
  constructor(client, interaction, options = {}) {
    this.client = client
    this.interaction = interaction
    this.title = options.title || 'How was your experience?'
    this.allowComment = options.allowComment !== false
    this.timeout = options.timeout || 60000
    this._onSubmit = null
    this._onTimeout = null
    this._replied = false
  }

  onSubmit(fn) { this._onSubmit = fn; return this }
  onTimeout(fn) { this._onTimeout = fn; return this }

  async send() {
    const buttons = ['⭐', '⭐⭐', '⭐⭐⭐', '⭐⭐⭐⭐', '⭐⭐⭐⭐⭐'].map((label, i) =>
      new Button().setCustomId(`fb_star_${i + 1}`).setLabel(label).secondary()
    )

    const row = new Row().addComponents(...buttons)

    await this.interaction.reply({
      embeds: [{
        title: this.title,
        description: 'Click a rating below:',
        color: 0xf5a623,
      }],
      components: [row.toJSON()],
    })

    this._replied = true

    const collected = await this._awaitComponent('fb_star_1','fb_star_2','fb_star_3','fb_star_4','fb_star_5')
    if (!collected) { this._onTimeout?.(); return }

    const rating = parseInt(collected.data.custom_id.split('_')[2])

    if (this.allowComment) {
      const input = new TextInput()
        .setCustomId('comment')
        .setLabel('Your comment (optional)')
        .setParagraph()
        .setRequired(false)

      const modal = new Modal()
        .setCustomId('fb_modal')
        .setTitle('Leave a comment')
        .addTextInput(input)

      await this.client.rest.post(
        `/interactions/${collected.id}/${collected.token}/callback`,
        { type: 9, data: modal.toJSON() },
      )

      const submission = await this._awaitModal('fb_modal')
      if (!submission) { this._onTimeout?.(); return }

      const comment = submission.data.components[0].components[0].value || ''

      await this.client.rest.post(
        `/interactions/${submission.id}/${submission.token}/callback`,
        { type: 7, data: { embeds: [{ title: '✅ Thanks for your feedback!', description: `You rated **${rating}/5**`, color: 0x57f287 }], components: [] } },
      )

      return this._onSubmit?.({ rating, comment, userId: this.interaction.member?.user?.id || this.interaction.user?.id })
    }

    await this.client.rest.post(
      `/interactions/${collected.id}/${collected.token}/callback`,
      { type: 7, data: { embeds: [{ title: '✅ Thanks!', description: `You rated **${rating}/5**`, color: 0x57f287 }], components: [] } },
    )

    return this._onSubmit?.({ rating, comment: '', userId: this.interaction.member?.user?.id || this.interaction.user?.id })
  }

  _awaitComponent(...customIds) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.client.off('interactionCreate', handler); resolve(null) }, this.timeout)
      const userId = this.interaction.member?.user?.id || this.interaction.user?.id

      const handler = (i) => {
        if (i.type !== 3) return
        if ((i.member?.user?.id || i.user?.id) !== userId) return
        if (!customIds.includes(i.data.custom_id)) return
        clearTimeout(timer)
        this.client.off('interactionCreate', handler)
        resolve(i)
      }

      this.client.on('interactionCreate', handler)
    })
  }

  _awaitModal(customId) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.client.off('interactionCreate', handler); resolve(null) }, this.timeout)

      const handler = (i) => {
        if (i.type !== 5 || i.data.custom_id !== customId) return
        clearTimeout(timer)
        this.client.off('interactionCreate', handler)
        resolve(i)
      }

      this.client.on('interactionCreate', handler)
    })
  }
}

module.exports = { Feedback }
