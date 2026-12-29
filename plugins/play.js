import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import p from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { fetch as undiciFetch } from 'undici'

var MWEB = 'https://m.youtube.com'
var UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36'
var API = 'https://test-api.vidssave.com/vapi/contentsite_api'
var SSE = 'https://test-api.vidssave.com/vapi/sse/contentsite_api'
var KEY = Buffer.from('4c9b7d2e'.repeat(3) + '4c9b7d21', 'utf8')
var IV = KEY.subarray(0, 16)
var VD = null

var run = (cmd, args, cwd) => new Promise(r => {
  var f = spawn(cmd, args, { stdio: 'ignore', cwd })
  f.on('error', () => r(0))
  f.on('close', c => r(c === 0))
})

var runs = n => !n ? null : n.simpleText || (n.runs && n.runs.map(x => x.text).join(''))

function findVids(n, out = []) {
  if (Array.isArray(n)) return n.forEach(x => findVids(x, out)), out
  if (!n || typeof n != 'object') return out
  var v = n.videoWithContextRenderer
  if (v && v.videoId && runs(v.lengthText)) out.push(v.videoId)
  for (var x of Object.values(n)) findVids(x, out)
  return out
}

async function searchId(q) {
  var m = String(q).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/)
  if (m) return m[1]
  if (!VD) {
    var h = await undiciFetch(MWEB + '/', { headers: { 'user-agent': UA } }).then(r => r.text()).catch(() => '')
    VD = (h.match(/"visitorData":"([^"]+)"/) || [])[1] || null
  }
  var r = await undiciFetch(MWEB + '/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'user-agent': UA, 'content-type': 'application/json', 'x-youtube-client-name': '2', 'x-youtube-client-version': '2.20261120.00.00', origin: MWEB, ...(VD ? { 'x-goog-visitor-id': VD } : {}) },
    body: JSON.stringify({ context: { client: { clientName: 'MWEB', clientVersion: '2.20261120.00.00', hl: 'es-US', gl: 'PE', ...(VD ? { visitorData: VD } : {}) } }, query: q })
  }).catch(() => null)
  var j = r && r.ok ? await r.json().catch(() => null) : null
  return (j && findVids(j.contents)[0]) || null
}

async function vsApi(ep, data) {
  var r = await undiciFetch(`${API}/${ep}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://vidssave.com', Referer: 'https://vidssave.com/', 'User-Agent': UA },
    body: new URLSearchParams({ hostname: 'vidssave.com', auth: '4c9b7d21', domain: 'api-ak.vidssave.com', ...data }).toString()
  }).catch(() => null)
  var j = r && r.ok ? await r.json().catch(() => null) : null
  if (!j) return null
  if (j.status == 1 && typeof j.data == 'string') {
    var d = crypto.createDecipheriv('aes-256-cbc', KEY, IV)
    d.setAutoPadding(false)
    j.data = JSON.parse(Buffer.concat([d.update(Buffer.from(j.data, 'base64')), d.final()]).toString('utf8').replace(/\0+$/, ''))
  }
  return j.data || null
}

async function vsLink(resItem) {
  var dl = await vsApi('media/download', { request: resItem.resource_content, no_encrypt: 1 })
  var tid = dl && dl.task_id
  if (!tid) return null
  var r = await undiciFetch(`${SSE}/media/download_query?${new URLSearchParams({ task_id: tid, download_domain: 'vidssave.com', origin: 'content_site' })}`, { headers: { 'User-Agent': UA, Accept: 'text/event-stream' } }).catch(() => null)
  if (!r || !r.body) return null
  var rd = r.body.getReader(), dec = new TextDecoder(), buf = ''
  var tm = setTimeout(() => rd.cancel().catch(() => {}), 120000)
  while (true) {
    var { done, value } = await rd.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    var i
    while ((i = buf.indexOf('\n\n')) != -1) {
      var line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:'))
      buf = buf.slice(i + 2)
      if (!line) continue
      try { var ev = JSON.parse(line.slice(5)) } catch { continue }
      if (ev.status == 'success' && ev.download_link) return clearTimeout(tm), ev.download_link
      if (ev.status == 'failed') return clearTimeout(tm), null
    }
  }
  clearTimeout(tm)
  return null
}

async function dlFile(link, file) {
  var u = String(link || '').replace('https://api.vidssave.com/api/contentsite_api', API)
  for (var i = 0; i < 10; i++) {
    var r = await undiciFetch(u, { headers: { 'User-Agent': UA }, redirect: 'manual' }).catch(() => null)
    if (!r) return 0
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u).toString(); continue }
    if (!r.ok) return 0
    var b = Buffer.from(await r.arrayBuffer())
    await fs.writeFile(file, b)
    return b.length
  }
  return 0
}

var handler = async (m, { conn, usedPrefix: pfx, text, command }) => {
  var [fmt, ...q] = (text || '').split(' ')
  var chat = m.chat || m.from
  if (!['mp3', 'mp4', 'mp3doc', 'mp4doc'].includes(fmt) || !q.length)
    return conn.reply(chat, `🍟 ${pfx + command} mp3|mp3doc|mp4|mp4doc nombre`, m)

  m.react('🕒').catch(() => {})
  var query = q.join(' '), isMp3 = fmt.includes('mp3'), isDoc = fmt.includes('doc')
  var max = (isDoc ? 1024 : 120) * 1048576
  var wd = await fs.mkdtemp(p.join(os.tmpdir(), 'yt-'))

  try {
    var id = await searchId(query)
    var info = id && await vsApi('media/parse', { origin: 'source', link: `https://www.youtube.com/watch?v=${id}` })
    var res = (info && info.resources) || []
    var title = ((info && info.title) || query).replace(/[/\\?%*:|"<>]/g, '_')

    if (isMp3) {
      var aud = res.find(r => r.type == 'audio') || res[0]
      var link = aud && await vsLink(aud)
      var raw = p.join(wd, 'a.' + (aud && aud.format || 'mp3').toLowerCase())
      var out = p.join(wd, 'a.ogg')
      if (!link || !await dlFile(link, raw) || !await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-vn', '-ac', '1', '-ar', '22050', '-c:a', 'libopus', '-b:a', '24k', '-application', 'audio', out]))
        return conn.reply(chat, '🍟 error', m).catch(() => {}), m.react('✖️').catch(() => {})
      var buf = await fs.readFile(out)
      if (buf.length > max) return conn.reply(chat, '🍟 supera el límite', m)
      await conn.sendMessage(chat, { [isDoc ? 'document' : 'audio']: buf, mimetype: isDoc ? 'audio/ogg' : 'audio/ogg; codecs=opus', fileName: `${title}.ogg`, ...(isDoc ? {} : { ptt: false }) }, { quoted: m })
    } else {
      var vid = res.find(r => r.type == 'video'), aud = res.find(r => r.type == 'audio')
      var vLink = vid && await vsLink(vid), aLink = aud && await vsLink(aud)
      var vp = p.join(wd, 'v.mp4'), ap = p.join(wd, 'a.m4a'), out = p.join(wd, 'out.mp4')
      var ok = vid && aud
        ? (vLink && aLink && await dlFile(vLink, vp) && await dlFile(aLink, ap) && await run('ffmpeg', ['-y', '-v', 'error', '-i', vp, '-i', ap, '-c', 'copy', out], wd))
        : ((vid || aud) && await dlFile(vLink || aLink, out))
      if (!ok) return conn.reply(chat, '🍟 error', m).catch(() => {}), m.react('✖️').catch(() => {})
      var st = await fs.stat(out)
      if (st.size > max) return conn.reply(chat, '🍟 supera el límite', m)
      await conn.sendMessage(chat, { [isDoc ? 'document' : 'video']: { url: out }, mimetype: 'video/mp4', ...(isDoc ? { fileName: `${title}.mp4` } : {}), caption: `🍟 ${title}` }, { quoted: m })
    }
    m.react('✅').catch(() => {})
  } catch (e) {
    console.error('🍟', e)
    await conn.reply(chat, '🍟 error', m).catch(() => {})
    m.react('✖️').catch(() => {})
  } finally {
    await fs.rm(wd, { recursive: true, force: true }).catch(() => {})
  }
}

handler.command = ['play']
export default handler
