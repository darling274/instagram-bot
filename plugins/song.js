import waveformLib from '../lib/waveform.js'

var { buildWaveform } = waveformLib

function titleFromRaw(raw) {
  var title = null
  var artist = null
  var visit = (node, depth = 0) => {
    if (depth > 10 || node === null || node === undefined || (title && artist)) return
    if (Array.isArray(node)) { node.forEach((n) => visit(n, depth + 1)); return }
    if (typeof node !== 'object') return
    if (!title && typeof node.title === 'string' && node.title.trim()) title = node.title.trim()
    if (!artist && (typeof node.display_artist === 'string' || typeof node.subtitle === 'string')) {
      var a = node.display_artist || node.subtitle
      if (a && a.trim()) artist = a.trim()
    }
    for (var k of Object.keys(node)) visit(node[k], depth + 1)
  }
  visit(raw)
  return [artist, title].filter(Boolean).join(' ') || title || null
}

let handler = async (m, { cnf, args, client, log }) => {
  async function resolveQuery(msg, a) {
    var q = String(a.text || '').trim()
    if (q) return q
    var target = msg.repliedToMessageId
    if (target && msg.threadIgid) {
      try {
        var { messages } = await client.getThreadMessages(msg.threadIgid)
        var orig = (messages || []).find((x) => String(x.id) === String(target))
        if (orig) return titleFromRaw(orig.raw) || orig.text || null
      } catch (e) {
        log(`🍟 ${String(e && e.message).slice(0, 80)}`)
      }
    }
    if (msg.type === 'music' || (msg.raw && (msg.raw.music || (msg.raw.content && msg.raw.content.music)))) {
      return titleFromRaw(msg.raw)
    }
    return null
  }

  async function shareSticker(q, msg) {
    var tracks = await client.searchMusic(q)
    if (!tracks.length) {
      log(`🍟 sin resultados "${q}"`)
      return null
    }
    var needle = q.toLowerCase()
    var best = tracks.find((t) => {
      var hay = `${t.artist || ''} ${t.title || ''}`.toLowerCase()
      return needle.split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
    }) || tracks[0]
    await client.sendMusic(best.audioClusterId || best.id, { threadIgid: msg.threadIgid, replyToMessageId: null })
    return best
  }

  var q = await resolveQuery(m, args)
  if (!q) return cnf.sendMessage(m.threadIgid, { text: '🍟 !song the cure boys dont cry' }, { quoted: m })
  await cnf.sendMessage(m.threadIgid, { react: { text: '🕛', key: { id: m.id } } }).catch(() => {})
  var shared = null
  try {
    shared = await shareSticker(q, m)
  } catch (e) {
    log(`🍟 ${String(e && e.message).slice(0, 100)}`)
  }
  if (shared) {
    var dur = shared.durationMs ? `${Math.round(shared.durationMs / 60000)}:${String(Math.round((shared.durationMs / 1000) % 60)).padStart(2, '0')}` : ''
    var nombre = `${shared.artist ? `${shared.artist} — ` : ''}${shared.title}`
    await cnf.sendMessage(m.threadIgid, { text: `🍟 ${nombre}${dur ? ` · ${dur}` : ''}` }, { quoted: m }).catch(() => {})
    if (shared.audio && typeof buildWaveform === 'function') {
      var wave = buildWaveform(shared.audio, shared.durationMs ? shared.durationMs / 1000 : 0)
      await cnf.sendMessage(m.threadIgid, { audio: shared.audio, amplitudes: wave.amplitudes, samplingFreq: wave.samplingFreq }).catch(() => {})
    }
  }
  await cnf.sendMessage(m.threadIgid, { react: { text: '🍟', key: { id: m.id } } }).catch(() => {})
}

handler.version = '1.0.0'
handler.description = 'song'
handler.command = ['!song']
export default handler
