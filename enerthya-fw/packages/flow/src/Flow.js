/**
 * @enerthya/flow
 * Text-based conversation flows using @enerthya/core client events.
 * No discord.js.
 *
 * @example
 * const { Flow } = require('@enerthya/flow')
 *
 * client.on('messageCreate', async (msg) => {
 *   if (msg.content === '!setup') {
 *     new Flow(client, msg)
 *       .ask('name', 'What is your name?')
 *       .ask('age', 'How old are you?', { validate: v => !isNaN(v), transform: Number })
 *       .onComplete(({ name, age }) => {
 *         client.rest.sendMessage(msg.channel_id, { content: `Hello ${name}, age ${age}!` })
 *       })
 *       .start()
 *   }
 * })
 */
class Flow {
  constructor(client, message, options = {}) {
    this.client = client
    this.message = message
    this.channelId = message.channel_id
    this.userId = message.author.id
    this.steps = []
    this.answers = {}
    this.timeout = options.timeout || 60000
    this.cancelWord = options.cancelWord || 'cancel'
    this._onComplete = null
    this._onCancel = null
    this._onTimeout = null
  }

  ask(key, question, options = {}) {
    this.steps.push({ key, question, ...options })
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

    await this.client.rest.sendMessage(this.channelId, {
      content: `\`[${index + 1}/${this.steps.length}]\` ${step.question}\n*Type \`${this.cancelWord}\` to cancel.*`,
    })

    const value = await this._awaitMessage()

    if (value === null) {
      await this.client.rest.sendMessage(this.channelId, { content: '⏰ Flow timed out.' })
      return this._onTimeout?.()
    }

    if (value.toLowerCase() === this.cancelWord) {
      await this.client.rest.sendMessage(this.channelId, { content: '❌ Flow cancelled.' })
      return this._onCancel?.()
    }

    if (step.validate && !step.validate(value)) {
      await this.client.rest.sendMessage(this.channelId, { content: step.errorMessage || '❌ Invalid input, try again.' })
      return this._runStep(index)
    }

    this.answers[step.key] = step.transform ? step.transform(value) : value
    await this._runStep(index + 1)
  }

  _awaitMessage() {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.client.off('messageCreate', handler)
        resolve(null)
      }, this.timeout)

      const handler = (msg) => {
        if (msg.author.id !== this.userId) return
        if (msg.channel_id !== this.channelId) return
        clearTimeout(timer)
        this.client.off('messageCreate', handler)
        resolve(msg.content.trim())
      }

      this.client.on('messageCreate', handler)
    })
  }
}

module.exports = { Flow }
