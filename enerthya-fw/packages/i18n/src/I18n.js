const fs = require('fs')
const path = require('path')

/**
 * @enerthya/i18n
 * Internationalization for Discord.js bots.
 *
 * @example
 * const { I18n } = require('@enerthya/i18n')
 *
 * const i18n = new I18n({ defaultLocale: 'en', localesPath: './locales' })
 * await i18n.load()
 *
 * i18n.t('welcome', { user: 'João' }, 'pt') // "Bem vindo, João!"
 * i18n.setGuildLocale(guildId, 'pt')
 */
class I18n {
  constructor(options = {}) {
    this.defaultLocale = options.defaultLocale || 'en'
    this.localesPath = options.localesPath || path.join(process.cwd(), 'locales')
    this._locales = new Map()
    this._userLocales = new Map()
    this._guildLocales = new Map()
  }

  async load() {
    if (!fs.existsSync(this.localesPath)) {
      console.warn(`[I18n] Locales path not found: ${this.localesPath}`)
      return this
    }
    const files = fs.readdirSync(this.localesPath).filter(f => f.endsWith('.json'))
    for (const file of files) {
      const locale = file.replace('.json', '')
      const data = JSON.parse(fs.readFileSync(path.join(this.localesPath, file), 'utf-8'))
      this._locales.set(locale, data)
    }
    console.log(`[I18n] Loaded locales: ${[...this._locales.keys()].join(', ')}`)
    return this
  }

  t(key, vars = {}, locale = null) {
    const lang = locale || this.defaultLocale
    const data = this._locales.get(lang) || this._locales.get(this.defaultLocale) || {}
    const value = key.split('.').reduce((obj, k) => obj?.[k], data)
    if (!value) { console.warn(`[I18n] Missing key "${key}" for locale "${lang}"`); return key }
    return value.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`)
  }

  for(locale) {
    return (key, vars = {}) => this.t(key, vars, locale)
  }

  setUserLocale(userId, locale) { this._userLocales.set(userId, locale) }
  getUserLocale(userId) { return this._userLocales.get(userId) || this.defaultLocale }
  setGuildLocale(guildId, locale) { this._guildLocales.set(guildId, locale) }
  getGuildLocale(guildId) { return this._guildLocales.get(guildId) || this.defaultLocale }
  getLocales() { return [...this._locales.keys()] }
  hasLocale(locale) { return this._locales.has(locale) }
}

module.exports = { I18n }
