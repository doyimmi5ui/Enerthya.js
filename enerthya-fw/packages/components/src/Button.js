// Button styles (Discord API values)
const ButtonStyle = { Primary: 1, Secondary: 2, Success: 3, Danger: 4, Link: 5 }

class Button {
  constructor() {
    this._data = { type: 2, style: ButtonStyle.Primary, label: null, custom_id: null, disabled: false, emoji: null }
  }

  setCustomId(id) { this._data.custom_id = id; return this }
  setLabel(label) { this._data.label = label; return this }
  setStyle(style) { this._data.style = typeof style === 'string' ? ButtonStyle[style] : style; return this }
  setDisabled(val = true) { this._data.disabled = val; return this }
  setEmoji(emoji) { this._data.emoji = typeof emoji === 'string' ? { name: emoji } : emoji; return this }

  primary() { return this.setStyle(ButtonStyle.Primary) }
  secondary() { return this.setStyle(ButtonStyle.Secondary) }
  success() { return this.setStyle(ButtonStyle.Success) }
  danger() { return this.setStyle(ButtonStyle.Danger) }

  toJSON() {
    return Object.fromEntries(Object.entries(this._data).filter(([, v]) => v !== null))
  }
}

class LinkButton {
  constructor() {
    this._data = { type: 2, style: ButtonStyle.Link, label: null, url: null, disabled: false }
  }

  setLabel(label) { this._data.label = label; return this }
  setURL(url) { this._data.url = url; return this }
  setDisabled(val = true) { this._data.disabled = val; return this }

  toJSON() { return { ...this._data } }
}

module.exports = { Button, LinkButton, ButtonStyle }
