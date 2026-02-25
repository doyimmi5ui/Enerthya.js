class Row {
  constructor() {
    this._data = { type: 1, components: [] }
  }

  addComponent(component) {
    this._data.components.push(component.toJSON ? component.toJSON() : component)
    return this
  }

  addComponents(...components) {
    components.flat().forEach(c => this.addComponent(c))
    return this
  }

  toJSON() { return { ...this._data } }
}

module.exports = { Row }
