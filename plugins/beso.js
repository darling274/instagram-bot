import { cleanUsername } from './_util.js'

var GIF_QUERIES = ['beso animado', 'kiss', 'beso enamorados', 'kiss love', 'beso romántico']
var STICKER_QUERIES = ['beso', 'kiss']

let handler = async (m, { cnf, args, cmd, client }) => {
  var argv = (args && args.argv) || []
  var raw = String(argv[0] || '').trim()

  if (!raw && argv.length === 0) {
    await cnf.sendMessage(m.threadIgid, { text: '🍟 ingresa el nombre del gif' }, { quoted: m }).catch(() => {})
    return
  }

  async function tagged() {
    if (raw) {
      var clean = cleanUsername(raw).replace(/[^A-Za-z0-9._]/g, '')
      if (!clean) return { error: true }
      var users = []
      try { users = await client.getThreadUsers(m.threadIgid) } catch (e) {}
      var hit = users.find((u) => u.username && String(u.username).toLowerCase() === clean.toLowerCase())
      if (!hit) return { error: true, notFound: clean }
      return { username: hit.username }
    }
    var users = []
    try { users = await client.getThreadUsers(m.threadIgid) } catch (e) {}
    var other = users.find((u) => !u.isSelf && !u.isAi && u.username)
    return other ? { username: other.username } : { error: true }
  }

  async function sendKissGif() {
    for (var q of GIF_QUERIES) {
      try { return await cnf.replyGif(q) } catch (e) {}
    }
    for (var q of STICKER_QUERIES) {
      try { return await cnf.replySticker(q) } catch (e) {}
    }
    return null
  }

  var target = await tagged()
  if (target.error) {
    if (target.notFound) {
      await cnf.sendMessage(m.threadIgid, { text: `🍟 no encontré a @${target.notFound}` }, { quoted: m }).catch(() => {})
      return
    }
    await cnf.sendMessage(m.threadIgid, { text: '🍟 ingresa el nombre del gif' }, { quoted: m }).catch(() => {})
    return
  }

  var sender = (m.from && (m.from.username || m.from.fullName)) || 'darling'

  await sendKissGif()

  var body = `🚩 @${target.username} ha recibido un beso de @${sender}`
  await cnf.mention(target.username, body).catch(async () => {
    await cnf.sendMessage(m.threadIgid, { text: body }, { quoted: m }).catch(() => {})
  })
  await cnf.sendMessage(m.threadIgid, { react: { text: '🍟', key: { id: m.id } } }).catch(() => {})
}

handler.version = '1.0.0'
handler.command = ['!kiss', '!beso', '!besar']

export default handler
