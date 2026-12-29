import metaaiLib from '../lib/metaai.js'

var { deepExpand, inspectMetaAIResponse, isMetaAIMessage } = metaaiLib

function shortJson(raw, max = 520000000) {
  try {
    var s = JSON.stringify(raw, null, 0) || '{}'
    return s.length > max ? `${s.slice(0, max)}…` : s
  } catch (e) { return String(raw).slice(0, max) }
}

let handler = async (m, { cnf, args, bot, client }) => {
  async function findRaw() {
    var threadFbid = m.threadIgid || m.threadId
    if (!threadFbid) return { raw: m.raw || null, id: m.id, meta: null }
    var { messages } = await client.getThreadMessages(threadFbid)
    var list = messages || []
    var orig = null
    if (m.repliedToMessageId) {
      orig = list.find((x) => String(x.id) === String(m.repliedToMessageId)) || null
    }
    if (!orig) {
      for (var i = list.length - 1; i >= 0; i -= 1) {
        if (!list[i].isFromMe) { orig = list[i]; break }
      }
    }
    if (!orig) return null
    var raw = orig.raw || (bot && bot._rawById ? bot._rawById.get(String(orig.id)) : null) || null
    return { raw, id: orig.id, meta: orig }
  }

  var mode = String((args && args.text) || '').trim().toLowerCase().split(/\s+/)[0] || ''
  var found = await findRaw()
  if (!found || !found.raw) {
    return cnf.sendMessage(m.threadIgid, { text: '🚩 No se pudo extraer el mensaje' }, { quoted: m })
  }

  var deep = deepExpand(found.raw)
  var isMeta = isMetaAIMessage(found.raw)
  var meta = isMeta ? inspectMetaAIResponse(found.raw) : null

  console.log(`🍟 message: ${found.id}`)
  console.log(JSON.stringify(deep, null, 2))

  var out
  if (mode === 'raw') out = shortJson(found.raw)
  else if (mode === 'deep') out = shortJson(deep)
  else if (mode === 'meta' && meta) out = JSON.stringify(meta)
  else if (meta) out = JSON.stringify(meta)
  else out = shortJson(deep)

  await cnf.sendMessage(m.threadIgid, { text: out.slice(0, 1000000) }, { quoted: m })
  await cnf.sendMessage(m.threadIgid, { react: { text: '🍟', key: { id: m.id } } }).catch(() => {})
}

handler.version = '2.0.0'
handler.description = '!descrypt'
handler.command = ['!descrypt', '!decrypt', '!raw']

export default handler
