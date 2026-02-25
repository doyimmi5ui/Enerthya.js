/**
 * @enerthya/components — Embed
 * Builds Discord embed objects as raw JSON.
 * Zero dependencies — no discord.js, nothing.
 *
 * @example
 * const { Embed } = require('@enerthya/components')
 *
 * const embed = new Embed()
 *   .setTitle('Hello!')
 *   .setDescription('World')
 *   .setColor(0x5865f2)
 *   .toJSON()
 */
class Embed {
  constructor(data = {}) {
    this._data = {
      title: data.title || null,
      description: data.description || null,
      url: data.url || null,
      color: data.color || null,
      timestamp: data.timestamp || null,
      footer: data.footer || null,
      image: data.image || null,
      thumbnail: data.thumbnail || null,
      author: data.author || null,
      fields: data.fields || [],
    }
  }

  setTitle(title) { this._data.title = title; return this }
  setDescription(desc) { this._data.description = desc; return this }
  setURL(url) { this._data.url = url; return this }
  setColor(color) {
    this._data.color = typeof color === 'string'
      ? parseInt(color.replace('#', ''), 16)
      : color
    return this
  }
  setTimestamp(date = new Date()) { this._data.timestamp = date instanceof Date ? date.toISOString() : date; return this }
  setFooter(text, iconUrl = null) { this._data.footer = { text, icon_url: iconUrl }; return this }
  setImage(url) { this._data.image = { url }; return this }
  setThumbnail(url) { this._data.thumbnail = { url }; return this }
  setAuthor(name, iconUrl = null, url = null) { this._data.author = { name, icon_url: iconUrl, url }; return this }

  addField(name, value, inline = false) {
    this._data.fields.push({ name, value, inline })
    return this
  }

  addFields(...fields) {
    fields.flat().forEach(f => this.addField(f.name, f.value, f.inline))
    return this
  }

  toJSON() {
    return Object.fromEntries(
      Object.entries(this._data).filter(([, v]) => v !== null && !(Array.isArray(v) && v.length === 0)),
    )
  }
}

module.exports = { Embed }
