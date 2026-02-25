const { Row } = require('./Row')

class TextInput {
  constructor() {
    this._data = { type: 4, custom_id: null, label: null, style: 1, placeholder: null, value: null, min_length: null, max_length: null, required: true }
  }

  setCustomId(id) { this._data.custom_id = id; return this }
  setLabel(label) { this._data.label = label; return this }
  setShort() { this._data.style = 1; return this }
  setParagraph() { this._data.style = 2; return this }
  setPlaceholder(text) { this._data.placeholder = text; return this }
  setValue(val) { this._data.value = val; return this }
  setMinLength(n) { this._data.min_length = n; return this }
  setMaxLength(n) { this._data.max_length = n; return this }
  setRequired(val = true) { this._data.required = val; return this }

  toJSON() {
    return Object.fromEntries(Object.entries(this._data).filter(([, v]) => v !== null))
  }
}

class Modal {
  constructor() {
    this._data = { title: null, custom_id: null, components: [] }
  }

  setTitle(title) { this._data.title = title; return this }
  setCustomId(id) { this._data.custom_id = id; return this }

  addTextInput(textInput) {
    this._data.components.push(new Row().addComponent(textInput).toJSON())
    return this
  }

  toJSON() { return { ...this._data } }
}

module.exports = { Modal, TextInput }
