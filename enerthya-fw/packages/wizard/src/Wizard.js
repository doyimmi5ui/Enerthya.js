// ✅ @enerthya/components — our own builders
// ❌ discord.js — never
const { Button, Select, Row, Modal, TextInput } = require('@enerthya/components')
const { EventEmitter } = require('events')

/**
 * @enerthya/wizard
 * Multi-step interaction flows built on @enerthya/core + @enerthya/components.
 * Zero discord.js.
 *
 * @example
 * const { Wizard } = require('@enerthya/wizard')
 *
 * new Wizard(client, interaction)
 *   .step('name', { ask: 'Channel name?', type: 'text' })
 *   .step('type', { ask: 'Channel type?', type: 'select', options: ['Text', 'Voice'] })
 *   .step('confirm', { ask: 'Confirm?', type: 'confirm' })
 *   .onComplete(async (answers) => { ... })
 *   .start()
 */
class Wizard extends EventEmitter {
  constructor(client, interaction, options = {}) {
    super()
    this.client = client
    this.interaction = interaction
    this.steps = []
    this.answers = {}
    this.timeout = options.timeout || 60000
    this._onComplete = null
    this._onCancel = null
    this._onTimeout = null
    this._replied = false
  }

  step(key, options) {
    this.steps.push({ key, ...options })
    return this
  }

  onComplete(fn) { this._onComplete = fn; return this }
  onCancel(fn) { this._onCancel = fn; return this }
  onTimeout(fn) { this._onTimeout = fn; return this }

  async start() {
    await this._runStep(0)
  }

  async _runStep(index) {
    if (index >= this.steps.length) return this._onComplete?.(this.answers)

    const step = this.steps[index]

    try {
      if (step.type === 'select') await this._handleSelect(step, index)
      else if (step.type === 'confirm') await this._handleConfirm(step, index)
      else if (step.type === 'modal') await this._handleModal(step, index)
      else await this._handleText(step, index)
    } catch (err) {
      if (err.message === 'TIMEOUT') return this._onTimeout?.()
      if (err.message === 'CANCEL') return this._onCancel?.()
      throw err
    }
  }

  async _handleText(step, index) {
    const cancelBtn = new Button().setCustomId('wiz_cancel').setLabel('Cancel').secondary()
    const row = new Row().addComponent(cancelBtn)

    await this._send({
      content: `📝 **Step ${index + 1}/${this.steps.length}**\n${step.ask}`,
      components: [row.toJSON()],
    })

    const value = await this._awaitMessage()
    if (value === null) throw new Error('TIMEOUT')
    if (value.toLowerCase() === 'cancel') throw new Error('CANCEL')

    if (step.type === 'number' && isNaN(value)) {
      await this._edit({ content: '❌ Enter a valid number. Try again:', components: [] })
      return this._runStep(index)
    }

    if (step.validate && !step.validate(value)) {
      await this._edit({ content: '❌ Invalid input. Try again:', components: [] })
      return this._runStep(index)
    }

    this.answers[step.key] = step.type === 'number' ? Number(value) : value
    await this._runStep(index + 1)
  }

  async _handleSelect(step, index) {
    const select = new Select()
      .setCustomId(`wiz_select_${index}`)
      .setPlaceholder('Select an option...')

    step.options.forEach(opt => select.addOption(opt, opt.toLowerCase().replace(/\s+/g, '_')))

    const cancelBtn = new Button().setCustomId('wiz_cancel').setLabel('Cancel').secondary()
    const row1 = new Row().addComponent(select)
    const row2 = new Row().addComponent(cancelBtn)

    await this._send({
      content: `🔽 **Step ${index + 1}/${this.steps.length}**\n${step.ask}`,
      components: [row1.toJSON(), row2.toJSON()],
    })

    const interaction = await this._awaitComponent(`wiz_select_${index}`)
    if (!interaction) throw new Error('TIMEOUT')

    this.answers[step.key] = interaction.data.values[0]
    await this._ackComponent(interaction)
    await this._runStep(index + 1)
  }

  async _handleConfirm(step, index) {
    const yes = new Button().setCustomId('wiz_yes').setLabel('✅ Confirm').success()
    const no = new Button().setCustomId('wiz_no').setLabel('❌ Cancel').danger()
    const row = new Row().addComponents(yes, no)

    await this._send({
      content: `✅ **Step ${index + 1}/${this.steps.length}**\n${step.ask}`,
      components: [row.toJSON()],
    })

    const interaction = await this._awaitComponent('wiz_yes', 'wiz_no')
    if (!interaction) throw new Error('TIMEOUT')

    if (interaction.data.custom_id === 'wiz_no') {
      await this._ackComponent(interaction)
      throw new Error('CANCEL')
    }

    this.answers[step.key] = true
    await this._ackComponent(interaction)
    await this._runStep(index + 1)
  }

  async _handleModal(step, index) {
    const input = new TextInput()
      .setCustomId('input')
      .setLabel(step.label || 'Your answer')
      .setParagraph()
      .setRequired(false)

    const modal = new Modal()
      .setCustomId(`wiz_modal_${index}`)
      .setTitle(step.ask)
      .addTextInput(input)

    // Show modal via raw REST
    await this.client.rest.post(
      `/interactions/${this.interaction.id}/${this.interaction.token}/callback`,
      { type: 9, data: modal.toJSON() },
    )

    const submission = await this._awaitModal(`wiz_modal_${index}`)
    if (!submission) throw new Error('TIMEOUT')

    this.answers[step.key] = submission.data.components[0].components[0].value
    await this.client.rest.post(
      `/interactions/${submission.id}/${submission.token}/callback`,
      { type: 6 },
    )

    await this._runStep(index + 1)
  }

  // ─── Await helpers ───────────────────────────────────────

  _awaitMessage() {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.client.off('messageCreate', handler)
        resolve(null)
      }, this.timeout)

      const handler = (msg) => {
        const userId = this.interaction.member?.user?.id || this.interaction.user?.id
        if (msg.author.id !== userId) return
        if (msg.channel_id !== this.interaction.channel_id) return
        clearTimeout(timer)
        this.client.off('messageCreate', handler)
        resolve(msg.content)
      }

      this.client.on('messageCreate', handler)
    })
  }

  _awaitComponent(...customIds) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.client.off('interactionCreate', handler)
        resolve(null)
      }, this.timeout)

      const handler = (i) => {
        if (i.type !== 3) return
        const userId = this.interaction.member?.user?.id || this.interaction.user?.id
        if (i.member?.user?.id !== userId && i.user?.id !== userId) return
        if (customIds.length && !customIds.includes(i.data.custom_id)) return
        clearTimeout(timer)
        this.client.off('interactionCreate', handler)
        resolve(i)
      }

      this.client.on('interactionCreate', handler)
    })
  }

  _awaitModal(customId) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.client.off('interactionCreate', handler)
        resolve(null)
      }, this.timeout)

      const handler = (i) => {
        if (i.type !== 5) return
        if (i.data.custom_id !== customId) return
        clearTimeout(timer)
        this.client.off('interactionCreate', handler)
        resolve(i)
      }

      this.client.on('interactionCreate', handler)
    })
  }

  async _send(data) {
    if (!this._replied) {
      await this.client.rest.replyInteraction(this.interaction.id, this.interaction.token, data)
      this._replied = true
    } else {
      await this.client.rest.editInteractionReply(this.interaction.application_id, this.interaction.token, data)
    }
  }

  async _edit(data) {
    await this.client.rest.editInteractionReply(this.interaction.application_id, this.interaction.token, data)
  }

  async _ackComponent(interaction) {
    await this.client.rest.post(
      `/interactions/${interaction.id}/${interaction.token}/callback`,
      { type: 7, data: { components: [] } },
    )
  }
}

module.exports = { Wizard }
