const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

const { sendMessage } = require('./send')
const { attachReplyHelpers } = require('ig-socket/src/core/bot')

function parseArgs(msg) {
  const text = String((msg && msg.text) || '')
  const parts = text.trim().split(/\s+/)
  const withoutCommand = parts.slice(1).join(' ')
  return {
    text: withoutCommand,
    rest: withoutCommand,
    argv: parts.slice(1).filter((p) => p.length),
    raw: text,
  }
}

class PluginManager {

  constructor(bot, { dir = null, config = null, log = console } = {}) {
    this.bot = bot
    this.dir = dir
      ? path.resolve(dir)
      : (process.env.IG_PLUGINS_DIR ? path.resolve(process.env.IG_PLUGINS_DIR) : path.join(__dirname, '..', 'plugins'))
    this.configPath = config ? path.resolve(config) : path.join(this.dir, 'config.json')
    this.log = log
    this.plugins = new Map()
    this.failed = new Map()
    this._configCache = null
    this._configLoaded = false
  }
  buildCnf(msg, bot) {
    const client = bot.client
    if (typeof msg.replyText !== 'function') attachReplyHelpers(bot, msg)
    const cnf = {
      client,
      bot,
      sendMessage: async (jidOrContent, contentOrOpts, opts = {}) => {
        if (jidOrContent && typeof jidOrContent === 'object' && !Array.isArray(jidOrContent) && !Buffer.isBuffer(jidOrContent)) {
          return sendMessage(client, msg.threadIgid, jidOrContent, contentOrOpts || {})
        }
        return sendMessage(client, String(jidOrContent), contentOrOpts, opts)
      },
    }
    for (const key of [
      'reply', 'replyText', 'replyImage', 'replyVideo', 'replyAudio', 'replyReel',
      'replySticker', 'replyMusic', 'replyGif', 'replyTo', 'react',
      'rich', 'richText', 'richCode',
      'uploadNote', 'uploadMusicNote', 'uploadMusicNoteParts', 'uploadNoteWithMusic',
      'mention', 'mentionMetaAI', 'askMetaAI', 'mentionAll',
    ]) {
      if (typeof msg[key] === 'function') cnf[key] = (...a) => msg[key](...a)
    }
    return cnf
  }
  handlerCtx(pluginName, msg, cmdName) {
    const manager = this
    return {
      cnf: this.buildCnf(msg, this.bot),
      args: parseArgs(msg),
      cmd: cmdName,
      bot: this.bot,
      client: this.bot.client,
      commands: this.bot.commands,
      config: {
        get(keyOrName, keyOrDef, def = undefined) {
          if (def !== undefined) return manager._configGet(keyOrName, keyOrDef, def)
          return manager._configGet(pluginName, keyOrName, keyOrDef)
        },
        all(name) { return manager._configAll(name || pluginName) },
      },
      log: (...a) => manager.log.log(`🍟 [${pluginName}]`, ...a),
    }
  }

  async loadAll() {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true })
      return []
    }
    const files = fs
      .readdirSync(this.dir)
      .filter((f) => f.endsWith('.js') && !f.startsWith('_') && !f.startsWith('config'))
      .sort()
    const loaded = []
    for (const f of files) {
      const plugin = await this.load(f)
      if (plugin) loaded.push(plugin.name)
    }
    return loaded
  }

  async load(fileOrName) {
    const file = fileOrName.endsWith('.js') ? fileOrName : `${fileOrName}.js`
    const full = path.isAbsolute(file) ? file : path.join(this.dir, file)
    let mod = null
    try {
      try { delete require.cache[require.resolve(full)] } catch (e) { }
      this._reloadSeq = (this._reloadSeq || 0) + 1
      mod = await import(`${pathToFileURL(full).href}?r=${this._reloadSeq}`)
    } catch (err) {
      this.failed.set(full, `🍟 error: ${err.message}`)
      this.bot.emit('error', new (require('./http').InstagramError)(`🍟 ${path.basename(full)}: ${err.message}`, { kind: 'plugin', detail: err.stack }))
      return null
    }
    const plugin = mod && mod.default !== undefined ? mod.default : mod
    return this.register(plugin, full)
  }

  normalize(plugin, file) {
    let fn = null
    let meta = {}
    if (typeof plugin === 'function') {
      fn = plugin
      meta = plugin
    } else if (plugin && typeof plugin.handler === 'function') {
      fn = plugin.handler
      meta = plugin
    }
    if (!fn) return null
    const triggers = (meta.command || meta.triggers || [])
      .map((t) => String(t).trim().toLowerCase()).filter(Boolean)
    if (!triggers.length) return null
    const explicitName = (typeof plugin === 'object' && plugin !== null && typeof plugin.name === 'string' && plugin.name)
      ? plugin.name
      : null
    const name = explicitName || path.basename(file || 'plugin.js').replace(/\.js$/, '')
    return {
      name: String(name),
      version: meta.version || '0.0.0',
      description: meta.description || '',
      triggers,
      handler: fn,
      events: meta.events || null,
    }
  }

  register(plugin, file = '<inline>') {
    const norm = this.normalize(plugin, file === '<inline>' ? 'plugin.js' : file)
    if (!norm) {
      this.failed.set(file, '🍟 formato inválido')
      return null
    }
    if (this.plugins.has(norm.name)) {
      this.failed.set(file, `🍟 duplicado: ${norm.name}`)
      return null
    }
    try {
      const events = norm.events && typeof norm.events === 'object' ? norm.events : null
      const addedTriggers = []
      try {
        if (events) {
          for (const [evt, fn] of Object.entries(events)) {
            if (typeof fn !== 'function') continue
            this.bot.on(evt, (msg) => {
              Promise.resolve().then(() => fn(msg, this.handlerCtx(norm.name, msg, null))).catch((err) => this._pluginError(`${norm.name}.${evt}`, err))
            })
          }
        }
        const dispatchWithCmd = (cmdName) => (msg, bot) => {
          const ctx = this.handlerCtx(norm.name, msg, cmdName)
          return norm.handler(msg, ctx)
        }
        for (const t of norm.triggers) {
          this.bot.command(t, dispatchWithCmd(t))
          addedTriggers.push(t)
        }
      } catch (regErr) {
        for (const t of addedTriggers) this.bot.commands.delete(t)
        throw regErr
      }
      this.plugins.set(norm.name, {
        name: norm.name,
        version: norm.version,
        description: norm.description,
        triggers: norm.triggers,
        file,
        handler: norm.handler,
      })
      return norm
    } catch (err) {
      const { InstagramError } = require('./http')
      this.bot.emit('error', new InstagramError(`🍟 error: ${err.message}`, { kind: 'plugin', detail: err.stack }))
      return null
    }
  }

  async reload(name) {
    const entry = this.plugins.get(name)
    if (!entry) return false
    for (const t of entry.triggers || []) {
      if (this.bot.commands.get(t) && this._ownerOf(t) === name) this.bot.commands.delete(t)
    }
    this.plugins.delete(name)
    return Boolean(await this.load(entry.file))
  }

  _ownerOf(trigger) {
    for (const [, p] of this.plugins) {
      if ((p.triggers || []).includes(trigger)) return p.name
    }
    return null
  }

  list() {
    return [...this.plugins.values()].map(({ name, version, description, triggers, file }) => ({ name, version, description, triggers, file }))
  }

  summary() {
    const lines = this.list().map((p) => `  · ${p.name} v${p.version}${p.description ? ` — ${p.description}` : ''}${p.triggers && p.triggers.length ? ` [${p.triggers.join(', ')}]` : ''}`)
    if (this.failed.size) {
      lines.push(`🍟 ${this.failed.size} fuera: ${[...this.failed.entries()].map(([f, why]) => `${path.basename(f)}: ${why}`).join('; ')}`)
    }
    return lines.join('\n')
  }

  _pluginError(where, err) {
    const { InstagramError } = require('./http')
    this.bot.emit('error', new InstagramError(`🍟 ${where}: ${err && err.message ? err.message : String(err)}`, { kind: 'plugin', detail: err && err.stack }))
  }

  _configGet(pluginName, key, def = null) {
    const cfg = this._loadConfig()
    const perPlugin = cfg && cfg[pluginName]
    return perPlugin && perPlugin[key] !== undefined ? perPlugin[key] : def
  }

  _configAll(pluginName) {
    const cfg = this._loadConfig()
    return (cfg && cfg[pluginName]) || {}
  }

  _loadConfig() {
    if (this._configLoaded) return this._configCache
    this._configLoaded = true
    try {
      if (fs.existsSync(this.configPath)) {
        this._configCache = JSON.parse(fs.readFileSync(this.configPath, 'utf8'))
      }
    } catch (e) {
      this.log.warn(`🍟 config.json mal (${e.message})`)
      this._configCache = {}
    }
    return this._configCache || {}
  }
}

module.exports = { PluginManager, parseArgs }
