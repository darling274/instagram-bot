const fs = require('fs')
const { Bot: CoreBot } = require('ig-socket/src/core/bot')

const sleepFor = (ms) => new Promise((r) => setTimeout(r, ms))

class Bot extends CoreBot {
  constructor(client) {
    super(client)
    this._commands = new Map()
  }

  command(name, handler) {
    this._commands.set(String(name).trim().toLowerCase(), handler)
    return this
  }

  get commands() {
    return this._commands
  }

  async usePlugins(dir = null, opts = {}) {
    const { PluginManager } = require('./plugins')
    const manager = new PluginManager(this, { ...(dir ? { dir } : {}), ...opts })
    await manager.loadAll()
    this.plugins = manager
    return manager
  }

  _failCommand(err, cmd) {
    if (err && typeof err === 'object') {
      if (!err.kind) err.kind = 'plugin'
      if (!err.cmd) err.cmd = cmd
    }
    this.emit('error', err)
  }

  async start(options = {}) {
    return super.start(options)
  }

  stop() {
    return super.stop()
  }

  _dispatchMessage(msg) {
    const alreadySeen = Boolean(msg && msg.id && this._dispatchedIds.has(String(msg.id)))
    super._dispatchMessage(msg)
    if (alreadySeen) return
    if (msg.type === 'text') {
      const firstToken = String(msg.text).trim().split(/\s+/)[0].toLowerCase()
      const stripped = firstToken.replace(/^[!./+#*~$,\-¡¿?]+/, '')
      const handler = (stripped && this._commands.get(`!${stripped}`)) || this._commands.get(firstToken)
      if (handler) {
        const cmdName = stripped ? `!${stripped}` : String(firstToken)
        try {
          const r = handler(msg, this)
          if (r && typeof r.catch === 'function') {
            r.catch((err) => this._failCommand(err, cmdName))
          }
        } catch (err) {
          this._failCommand(err, cmdName)
        }
      }
    }
  }
}

module.exports = { Bot, sleepFor }
