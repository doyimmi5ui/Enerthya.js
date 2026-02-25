class Select {
  constructor() {
    this._data = { type: 3, custom_id: null, placeholder: null, min_values: 1, max_values: 1, disabled: false, options: [] }
  }

  setCustomId(id) { this._data.custom_id = id; return this }
  setPlaceholder(text) { this._data.placeholder = text; return this }
  setMinValues(n) { this._data.min_values = n; return this }
  setMaxValues(n) { this._data.max_values = n; return this }
  setDisabled(val = true) { this._data.disabled = val; return this }

  addOption(label, value, description = null, emoji = null, isDefault = false) {
    this._data.options.push({
      label, value,
      ...(description ? { description } : {}),
      ...(emoji ? { emoji: typeof emoji === 'string' ? { name: emoji } : emoji } : {}),
      default: isDefault,
    })
    return this
  }

  addOptions(...options) {
    options.flat().forEach(o => this.addOption(o.label, o.value, o.description, o.emoji, o.default))
    return this
  }

  toJSON() {
    return Object.fromEntries(Object.entries(this._data).filter(([, v]) => v !== null))
  }
}

module.exports = { Select }
