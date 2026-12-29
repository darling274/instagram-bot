const crypto = require('crypto')

const MWEB = 'https://m.youtube.com'
const HL = 'es-US'
const GL = 'PE'
const ACCEPT_LANGUAGE = 'es-US,es-419;q=0.9,es;q=0.8'
const MWEB_UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36'
const MWEB_VERSION = '2.20261120.00.00'

const session = { cookies: new Map(), visitorData: null, key: null }

function parseCookies(str) {
  for (const part of String(str || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) session.cookies.set(part.slice(0, i).trim(), part.slice(i + 1).trim())
  }
}
parseCookies(process.env.YOUTUBE_COOKIES)

const cookieHeader = () => [...session.cookies].map(([k, v]) => `${k}=${v}`).join('; ')
const loggedIn = () => Boolean(session.cookies.get('LOGIN_INFO') && (session.cookies.get('SAPISID') || session.cookies.get('__Secure-3PAPISID')))

function sidAuth(origin) {
  const mk = (scheme, sid) => {
    if (!sid) return null
    const ts = Math.floor(Date.now() / 1000)
    return `${scheme} ${ts}_${crypto.createHash('sha1').update(`${ts} ${sid} ${origin}`).digest('hex')}`
  }
  const g = (n) => session.cookies.get(n)
  return [mk('SAPISIDHASH', g('SAPISID') || g('__Secure-3PAPISID')), mk('SAPISID1PHASH', g('__Secure-1PAPISID')), mk('SAPISID3PHASH', g('__Secure-3PAPISID'))]
    .filter(Boolean).join(' ') || null
}

let undici = null
const agents = new Map()

async function agentFor(proxy) {
  if (!proxy) return undefined
  if (!undici) undici = await import('undici')
  if (!agents.has(proxy)) agents.set(proxy, new undici.ProxyAgent({ uri: proxy }))
  return agents.get(proxy)
}

async function rawFetch(url, opts, proxy) {
  const dp = await agentFor(proxy)
  if (!dp) return fetch(url, opts)
  return undici.fetch(url, { ...opts, dispatcher: dp })
}

async function http(url, opts = {}, timeoutMs = 15000, proxy) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const res = await rawFetch(url, { ...opts, signal: ctl.signal }, proxy)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res
  } finally {
    clearTimeout(t)
  }
}

async function ensureSession(proxy) {
  const key = proxy || 'direct'
  if (session.key === key) return
  try {
    const res = await http(`${MWEB}/`, { headers: { 'user-agent': MWEB_UA, 'accept-language': ACCEPT_LANGUAGE } }, 15000, proxy)
    const html = await res.text()
    const v = html.match(/"VISITOR_DATA"\s*:\s*"([^"]+)"/) || html.match(/"visitorData"\s*:\s*"([^"]+)"/)
    if (v) session.visitorData = v[1]
  } catch (e) {}
  session.key = key
}

async function youtubei(endpoint, body, withAuth, proxy) {
  const headers = {
    'user-agent': MWEB_UA,
    'content-type': 'application/json',
    accept: '*/*',
    'accept-language': ACCEPT_LANGUAGE,
    'x-youtube-client-name': '2',
    'x-youtube-client-version': MWEB_VERSION,
    origin: MWEB,
  }
  if (session.visitorData) headers['x-goog-visitor-id'] = session.visitorData
  if (withAuth && session.cookies.size) {
    headers.cookie = cookieHeader()
    const auth = loggedIn() && sidAuth(MWEB)
    if (auth) Object.assign(headers, { authorization: auth, 'x-origin': MWEB, 'x-youtube-bootstrap-logged-in': 'true', 'x-goog-authuser': '0' })
  }
  const res = await http(`${MWEB}/youtubei/v1/${endpoint}?prettyPrint=false`, { method: 'POST', headers, body: JSON.stringify(body) }, 15000, proxy)
  return res.json()
}

const runsText = (n) => (!n ? null : n.simpleText || (Array.isArray(n.runs) ? n.runs.map((r) => r.text).join('') : null))

function collectVideos(node, out) {
  if (Array.isArray(node)) node.forEach((x) => collectVideos(x, out))
  else if (node && typeof node === 'object') {
    const v = node.videoWithContextRenderer
    if (v && v.videoId) {
      out.push({
        videoId: v.videoId,
        title: runsText(v.headline),
        channel: runsText(v.shortBylineText),
        duration: runsText(v.lengthText),
        views: runsText(v.shortViewCountText),
        published: runsText(v.publishedTimeText),
      })
    }
    for (const x of Object.values(node)) if (x && typeof x === 'object') collectVideos(x, out)
  }
}

async function searchWeb(query, limit = 5, { proxy } = {}) {
  try {
    await ensureSession(proxy)
    const res = await http(`${MWEB}/results?search_query=${encodeURIComponent(query)}&hl=${HL}&gl=${GL}`,
      { headers: { 'user-agent': MWEB_UA, 'accept-language': ACCEPT_LANGUAGE } }, 15000, proxy)
    const html = await res.text()
    const m = html.match(/ytInitialData\s*=\s*(\{.+?\})\s*;\s*<\/script>/s)
    if (!m) return []
    let json
    try { json = JSON.parse(m[1]) } catch (e) { return [] }
    const out = []
    collectVideos(json, out)
    const seen = new Set()
    return out.filter((v) => v.duration && !seen.has(v.videoId) && seen.add(v.videoId)).slice(0, limit)
  } catch (e) {
    return []
  }
}

async function search(query, limit = 5, { proxy } = {}) {
  await ensureSession(proxy)
  try {
    const json = await youtubei('search', {
      context: {
        client: {
          clientName: 'MWEB',
          clientVersion: MWEB_VERSION,
          hl: HL,
          gl: GL,
          utcOffsetMinutes: -300,
          ...(session.visitorData ? { visitorData: session.visitorData } : {}),
        },
      },
      query,
    }, true, proxy)
    const out = []
    collectVideos(json.contents, out)
    const seen = new Set()
    const hits = out.filter((v) => v.duration && !seen.has(v.videoId) && seen.add(v.videoId)).slice(0, limit)
    if (hits.length) return hits
  } catch (e) {}
  return searchWeb(query, limit, { proxy })
}

module.exports = { search, searchWeb }
