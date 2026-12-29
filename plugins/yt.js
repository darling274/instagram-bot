import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import p from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { fetch as undiciFetch } from 'undici'
import waveformLib from '../lib/waveform.js'

const buildWaveform = waveformLib.buildWaveform
const MWEB = 'https://m.youtube.com'
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36'
const API = 'https://test-api.vidssave.com/vapi/contentsite_api'
const SSE = 'https://test-api.vidssave.com/vapi/sse/contentsite_api'
const KEY = Buffer.from('4c9b7d2e'.repeat(3) + '4c9b7d21', 'utf8')
const IV = KEY.subarray(0, 16)
let VD = null

const run = (cmd, args, cwd) => new Promise(r => {
  const f = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'], cwd })
  let err = ''
  f.stderr?.on('data', d => { err += d.toString() })
  f.on('error', e => r({ ok: false, err: e.message }))
  f.on('close', c => r({ ok: c === 0, err: err.slice(-300) }))
})

const runs = n => !n ? null : n.simpleText || (n.runs && n.runs.map(x => x.text).join(''))

function findVids(n, out = []) {
  if (Array.isArray(n)) return n.forEach(x => findVids(x, out)), out
  if (!n || typeof n != 'object') return out
  const v = n.videoWithContextRenderer
  if (v && v.videoId && runs(v.lengthText)) out.push(v.videoId)
  for (const x of Object.values(n)) findVids(x, out)
  return out
}

async function searchId(q) {
  const m = String(q).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/)
  if (m) return m[1]
  if (!VD) {
    const h = await undiciFetch(MWEB + '/', { headers: { 'user-agent': UA } }).then(r => r.text()).catch(() => '')
    VD = (h.match(/"visitorData":"([^"]+)"/) || [])[1] || null
  }
  const r = await undiciFetch(MWEB + '/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'user-agent': UA,
      'content-type': 'application/json',
      'x-youtube-client-name': '2',
      'x-youtube-client-version': '2.20261120.00.00',
      origin: MWEB,
      ...(VD ? { 'x-goog-visitor-id': VD } : {})
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'MWEB',
          clientVersion: '2.20261120.00.00',
          hl: 'es-US',
          gl: 'PE',
          ...(VD ? { visitorData: VD } : {})
        }
      },
      query: q
    })
  }).catch(() => null)
  const j = r && r.ok ? await r.json().catch(() => null) : null
  return (j && findVids(j.contents)[0]) || null
}

async function vsApi(ep, data) {
  const r = await undiciFetch(`${API}/${ep}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Origin: 'https://vidssave.com',
      Referer: 'https://vidssave.com/',
      'User-Agent': UA
    },
    body: new URLSearchParams({
      hostname: 'vidssave.com',
      auth: '4c9b7d21',
      domain: 'api-ak.vidssave.com',
      ...data
    }).toString()
  }).catch(() => null)
  const j = r && r.ok ? await r.json().catch(() => null) : null
  if (!j) return null
  if (j.status == 1 && typeof j.data == 'string') {
    const d = crypto.createDecipheriv('aes-256-cbc', KEY, IV)
    d.setAutoPadding(false)
    j.data = JSON.parse(Buffer.concat([d.update(Buffer.from(j.data, 'base64')), d.final()]).toString('utf8').replace(/\0+$/, ''))
  }
  return j.data || null
}

async function vsLink(resItem) {
  const dl = await vsApi('media/download', { request: resItem.resource_content, no_encrypt: 1 })
  const tid = dl && dl.task_id
  if (!tid) return null
  const r = await undiciFetch(`${SSE}/media/download_query?${new URLSearchParams({ task_id: tid, download_domain: 'vidssave.com', origin: 'content_site' })}`, {
    headers: { 'User-Agent': UA, Accept: 'text/event-stream' }
  }).catch(() => null)
  if (!r || !r.body) return null
  const rd = r.body.getReader(), dec = new TextDecoder()
  let buf = ''
  const tm = setTimeout(() => rd.cancel().catch(() => {}), 120000)
  while (true) {
    const { done, value } = await rd.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n\n')) != -1) {
      const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:'))
      buf = buf.slice(i + 2)
      if (!line) continue
      let ev
      try { ev = JSON.parse(line.slice(5)) } catch { continue }
      if (ev.status == 'success' && ev.download_link) return clearTimeout(tm), ev.download_link
      if (ev.status == 'failed') return clearTimeout(tm), null
    }
  }
  clearTimeout(tm)
  return null
}

async function dlBuf(link) {
  let u = String(link || '').replace('https://api.vidssave.com/api/contentsite_api', API)
  for (let i = 0; i < 10; i++) {
    const r = await undiciFetch(u, { headers: { 'User-Agent': UA }, redirect: 'manual' }).catch(() => null)
    if (!r) return null
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      u = new URL(r.headers.get('location'), u).toString()
      continue
    }
    if (!r.ok) return null
    return Buffer.from(await r.arrayBuffer())
  }
  return null
}

const handler = async (msg, { cnf, args, cmd, config, log }) => {
  const label = cmd || '!yta'
  const url = String((args && args.text) || '').trim()
  const chat = msg.threadIgid || msg.from || msg.chat
  if (!url) return cnf.sendMessage(chat, { text: `🍟 ${label} url` }, { quoted: msg })

  const maxAudio = Number(config?.get?.('play', 'maxAudioMb', 25) ?? 25) * 1048576
  const maxVideo = Number(config?.get?.('play', 'maxVideoMb', 60) ?? 60) * 1048576
  const isVid = label == '!ytv' || label == '!ytmp4'
  const react = e => cnf.sendMessage(msg.from || chat, { react: { text: e, key: { id: msg.id } } }).catch(() => {})

  await react('🕛')
  const wd = await fs.mkdtemp(p.join(os.tmpdir(), 'yt-'))

  try {
    const id = await searchId(url)
    if (!id) throw new Error('No se encontró ID de YouTube')

    const info = await vsApi('media/parse', { origin: 'source', link: `https://www.youtube.com/watch?v=${id}` })
    if (!info) throw new Error('vidssave media/parse devolvió null')

    const res = info.resources || []
    const title = info.title || 'YouTube'
    await cnf.sendMessage(chat, { text: `🍟 ${title}` }, { quoted: msg }).catch(() => {})

    if (!isVid) {
      const aud = res.find(r => r.type == 'audio') || res[0]
      if (!aud) throw new Error('Sin recurso de audio')
      const link = await vsLink(aud)
      if (!link) throw new Error('Sin enlace de descarga de audio')
      const rawBuf = await dlBuf(link)
      if (!rawBuf?.length) throw new Error('Descarga de audio vacía')

      const raw = p.join(wd, 'a.' + ((aud.format) || 'mp3').toLowerCase())
      const out = p.join(wd, 'a.ogg')
      await fs.writeFile(raw, rawBuf)
      const ff = await run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-vn', '-ac', '1', '-ar', '22050', '-c:a', 'libopus', '-b:a', '24k', '-application', 'audio', out], wd)
      if (!ff.ok) throw new Error(`ffmpeg audio: ${ff.err}`)

      const buf = await fs.readFile(out)
      if (!buf.length) throw new Error('OGG vacío')
      if (buf.length > maxAudio) throw new Error(`Audio supera ${Math.round(maxAudio / 1048576)}MB`)

      const wave = buildWaveform ? buildWaveform(buf, Number(info.duration) || 0) : null
      const payload = {
        audio: buf,
        filename: `audio_${id}.ogg`,
        mimeType: 'audio/ogg; codecs=opus',
        ...(wave ? { amplitudes: wave.amplitudes, samplingFreq: wave.samplingFreq } : {})
      }
      await cnf.sendMessage(chat, payload)
    } else {
      const vid = res.find(r => r.type == 'video')
      const aud = res.find(r => r.type == 'audio')
      const vLink = vid && await vsLink(vid)
      const aLink = aud && await vsLink(aud)
      const vBuf = vLink && await dlBuf(vLink)
      const aBuf = aLink && await dlBuf(aLink)

      const vp = p.join(wd, 'v.mp4')
      const ap = p.join(wd, 'a.m4a')
      const out = p.join(wd, 'out.mp4')

      if (vid && aud && vBuf?.length && aBuf?.length) {
        await Promise.all([fs.writeFile(vp, vBuf), fs.writeFile(ap, aBuf)])
        const ff = await run('ffmpeg', ['-y', '-v', 'error', '-i', vp, '-i', ap, '-c', 'copy', out], wd)
        if (!ff.ok) throw new Error(`ffmpeg mux: ${ff.err}`)
      } else if (vid && vBuf?.length) {
        await fs.writeFile(out, vBuf)
      } else {
        throw new Error('No se pudo obtener video/audio')
      }

      const buf = await fs.readFile(out)
      if (!buf.length) throw new Error('MP4 vacío')
      if (buf.length > maxVideo) throw new Error(`Video supera ${Math.round(maxVideo / 1048576)}MB`)

      await cnf.sendMessage(chat, { video: buf, filename: `video_${id}.mp4`, mimeType: 'video/mp4' })
    }

    await react('✅')
  } catch (e) {
    const msgErr = String(e?.message || e).slice(0, 160)
    if (log) log(`🍟 ${msgErr}`)
    console.error('🍟 play error:', e)
    await cnf.sendMessage(chat, { text: `🍟 ${msgErr}` }, { quoted: msg }).catch(() => {})
    await react('✖️')
  } finally {
    await fs.rm(wd, { recursive: true, force: true }).catch(() => {})
  }
}

handler.version = '1.2.1'
handler.command = ['!yta', '!ytmp3', '!ytv', '!ytmp4']
export default handler
