const path = require('path')
const fs = require('fs')
const readline = require('readline')
const ui = require('./ui')

const ROOT = path.join(__dirname, '..')
const SESSION_DIR = path.join(ROOT, 'session')
const IGNORED = /(_backup|_muerta|challenge-pending|login-web)/i

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((res) => rl.question(q, (a) => { rl.close(); res(String(a || '').trim()) }))
}

function parseCookieEditorInput(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text)
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.cookies) ? parsed.cookies : null)
      if (arr && arr.length) return arr
    } catch (_) {}
  }
  if (text.includes('sessionid=') || text.includes('csrftoken=') || text.includes(';')) {
    const cookies = text.split(';').map((part) => part.trim()).filter(Boolean).map((pair) => {
      const eq = pair.indexOf('=')
      if (eq === -1) return null
      return {
        name: pair.slice(0, eq).trim(),
        value: pair.slice(eq + 1).trim(),
        domain: '.instagram.com',
        path: '/',
      }
    }).filter(Boolean)
    if (cookies.length) return cookies
  }
  return null
}

async function saveCookiesAsSession(client, username, cookies) {
  fs.mkdirSync(SESSION_DIR, { recursive: true })
  const tempFile = path.join(SESSION_DIR, `.cookie-import-${Date.now()}.json`)
  fs.writeFileSync(tempFile, JSON.stringify(cookies, null, 2))
  try {
    if (typeof client.importSessionFromCookies === 'function') {
      await client.importSessionFromCookies(tempFile)
    } else if (typeof client.loadSession === 'function') {
      await client.loadSession(tempFile)
    }
    const targetName = `${client.username || username || 'cuenta'}.json`
    const targetFile = path.join(SESSION_DIR, targetName)
    client.sessionFile = targetFile
    if (typeof client.saveSession === 'function') {
      client.saveSession()
    } else {
      fs.copyFileSync(tempFile, targetFile)
    }
    return targetFile
  } finally {
    fs.rmSync(tempFile, { force: true })
  }
}

function candidateSessions() {
  const list = []
  if (process.env.IG_SESSION_FILE) list.push(path.resolve(process.env.IG_SESSION_FILE))
  if (fs.existsSync(SESSION_DIR)) {
    const files = fs.readdirSync(SESSION_DIR)
      .filter((f) => f.endsWith('.json') && !IGNORED.test(f))
      .map((f) => ({ f: path.join(SESSION_DIR, f), m: fs.statSync(path.join(SESSION_DIR, f)).mtimeMs }))
      .sort((a, b) => b.m - a.m)
      .map((x) => x.f)
    list.push(...files)
  }
  for (const f of ['ig_session.json', 'session.json']) if (fs.existsSync(path.resolve(f))) list.push(path.resolve(f))
  return [...new Set(list.filter((f) => fs.existsSync(f)))]
}

function newestCapture() {
  const dirs = [process.cwd(), ROOT, SESSION_DIR]
  const re = /^starlight-(cookies|network|all)-.*\.json$/i
  let best = null
  for (const dir of new Set(dirs)) {
    if (!fs.existsSync(dir)) continue
    for (const name of fs.readdirSync(dir)) {
      if (!re.test(name)) continue
      const file = path.join(dir, name)
      const m = fs.statSync(file).mtimeMs
      if (!best || m > best.m) best = { file, m }
    }
  }
  return best && best.file
}

const short = (e) => String(e && e.message).split('.').slice(0, 2).join('.')

async function getSession(client) {
  const { interactiveLoginHandlers } = require('./interactive-login')
  const arg = process.argv[2]

  if (arg) {
    await client.importSessionFromCookies(path.resolve(arg))
    client.sessionFile = path.join(SESSION_DIR, `${client.username || 'cuenta'}.json`)
    client.saveSession()
    ui.ok(`🍟 ${path.basename(arg)} @${client.username || '?'}`)
    return
  }

  for (const file of candidateSessions()) {
    try {
      await client.loadSession(file)
      client.sessionFile = file
      ui.ok(`🍟 ${ui.paint(ui.C.white, path.basename(file))} @${client.username || '?'} · ${client.userId || '?'}`)
      return
    } catch (e) {
      if (e.kind === 'network') {
        throw Object.assign(new Error(`🍟 sin red (${short(e)})`), { kind: 'network' })
      }
      ui.warn(`🍟 ${path.basename(file)} caído: ${short(e)}`)
    }
  }

  const cap = newestCapture()
  if (cap) {
    ui.info(`🍟 cap ${path.basename(cap)}`)
    try {
      await client.importSessionFromCookies(cap)
      client.sessionFile = path.join(SESSION_DIR, `${client.username || 'cuenta'}.json`)
      client.saveSession()
      ui.ok(`🍟 cap ok @${client.username || '?'}`)
      return
    } catch (e) {
      ui.warn(`🍟 cap fuera: ${short(e)}`)
    }
  }

  let username = process.env.IG_USERNAME
  let secret = process.env.IG_PASSWORD
  if (!username && !secret) {
    if (!process.stdin.isTTY) {
      throw Object.assign(new Error('🍟 sin sesión y sin tty'), { kind: 'no_session' })
    }
    console.log('')
    ui.info('🍟 user / pass or cookies')
    username = (await ask(`${ui.paint(ui.C.red, '›')} user: `)).replace(/^@/, '')
    secret = await ask(`${ui.paint(ui.C.red, '›')} pass or cookies: `)
    if (!secret) throw Object.assign(new Error('🍟 faltan datos'), { kind: 'no_session' })
  }

  const cookies = parseCookieEditorInput(secret)
  if (cookies) {
    const saved = await saveCookiesAsSession(client, username, cookies)
    ui.ok(`🍟 cookies -> ${path.basename(saved)} @${client.username || username || '?'}`)
    return
  }

  if (!username || !secret) throw Object.assign(new Error('🍟 faltan datos'), { kind: 'no_session' })

  const { LoginGuard } = require('../index')
  const guard = new LoginGuard(SESSION_DIR, { logger: console })
  const verdict = guard.canLogin()
  if (!verdict.ok) {
    throw Object.assign(new Error(`🍟 guard activo (${verdict.reason})`), { kind: 'login_cooldown' })
  }
  guard.noteAttempt()
  client.sessionFile = path.join(SESSION_DIR, `${username}.json`)
  ui.info(`🍟 login @${username}`)
  const handlers = interactiveLoginHandlers()
  try {
    await client.login({ username, password: secret, ...(handlers || {}) })
    guard.noteSuccess()
    client.saveSession()
    ui.ok(`🍟 @${client.username} -> ${path.basename(client.sessionFile)}`)
  } catch (err) {
    const kind = err && err.kind ? err.kind : 'unknown'
    const { flagged, cooldownMs } = guard.noteFailure(kind)
    if (flagged) {
      err.message += ` · traba ${Math.round(cooldownMs / 60000)}m`
    }
    throw err
  }
}

async function main() {
  const { Client, Bot } = require('../index')
  console.log('')
  ui.printLogo()
  console.log('')

  const client = new Client({})
  await getSession(client)

  const bot = new Bot(client)
  bot.on('realtime_error', (e) => ui.err(`🍟 rt: ${e}`))
  bot.on('ratelimit', ({ waitMs, streak }) => ui.warn(`🍟 freno ${Math.round(waitMs / 1000)}s x${streak}`))

  let lastLine = null; let lastAt = 0; let hidden = 0
  bot.on('error', (err) => {
    const label = err && err.cmd ? err.cmd : (err && err.kind) || 'bot'
    const line = `🍟 [${label}] ${err.message}`
    const now = Date.now()
    if (line === lastLine && now - lastAt < 180000) { hidden += 1; return }
    if (hidden) ui.warn(`🍟 +${hidden} igual`)
    hidden = 0; lastLine = line; lastAt = now
    ui.err(line)
    if (err.detail && err.kind !== 'plugin') ui.err(`🍟 ${String(typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)).slice(0, 300)}`)
  })

  attachEcho(bot, ui)

  const pluginsDir = process.env.IG_PLUGINS_DIR || path.join(ROOT, 'plugins')
  const manager = await bot.usePlugins(pluginsDir, { log: ui.pluginLogger })
  if (process.env.IG_PLUGINS || process.env.IG_PLUGINS_SKIP) {
    const only = process.env.IG_PLUGINS ? new Set(process.env.IG_PLUGINS.split(',').map((s) => s.trim())) : null
    const skip = new Set((process.env.IG_PLUGINS_SKIP || '').split(',').map((s) => s.trim()).filter(Boolean))
    for (const p of manager.list()) if (!((!only || only.has(p.name)) && !skip.has(p.name))) manager.plugins.delete(p.name)
  }
  const active = manager.list()
  if (manager.failed.size) ui.warn(`🍟 fallaron: ${[...manager.failed.keys()].map((f) => path.basename(f)).join(', ')}`)

  const POLL_MS = Math.max(10000, Number(process.env.IG_POLL_INTERVAL_MS) || 10000)
  await bot.start({ strategy: 'auto', intervalMs: POLL_MS })

  console.log('')
  ui.banner({
    account: client.username || '?',
    plugins: active,
    commands: [...bot.commands.keys()].sort(),
  })
  console.log('')

  process.on('SIGINT', () => { console.log(''); ui.sys('🍟 off'); process.exit(0) })

  process.on('unhandledRejection', (err) => {
    ui.err(`🍟 prom: ${err && err.message ? err.message : err}`)
  })
  process.on('uncaughtException', (err) => {
    ui.err(`🍟 exc: ${err && err.message ? err.message : err}`)
  })
}

function run() {
  main().catch((err) => {
    ui.err(`🍟 [${err.kind || 'unknown'}] ${err.message}`)
    if (err.detail) ui.err(`🍟 ${String(typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)).slice(0, 300)}`)
    process.exit(1)
  })
}

function attachEcho(bot, ui) {
  bot.on('message', (msg) => {
    if (!msg || !msg.id) return
    const who = (msg.from && (msg.from.username || msg.from.fullName || msg.from.userId)) || '?'
    const own = msg.isFromMe ? '(yo) ' : ''
    let body
    if (msg.text && String(msg.text).trim()) body = String(msg.text).replace(/\s+/g, ' ').slice(0, 90)
    else if (msg.viewOnce) body = '[1x]'
    else if (Array.isArray(msg.images) && msg.images.length > 1) body = `[img x${msg.images.length}]`
    else if (msg.type === 'sticker') body = '[stk]'
    else if (msg.type === 'call' && msg.call && msg.call.action) body = `[call ${msg.call.action}]`
    else body = `[${msg.type || 'msg'}]`
    ui.incoming(msg.type || 'text', `🍟 ${own}${who}`, body)
  })
}

module.exports = { run, main, attachEcho }
