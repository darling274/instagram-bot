import { cleanUsername } from './_util.js'

var MAX_PER_PASS = 10
var FRESH_WINDOW_MS = 72 * 60 * 60 * 1000
var ACTION_DELAY_MS = 800
var MIN_MINUTES = 5
var DEFAULT_MINUTES = 10

var timers = new Map()
var state = { threads: {} }

var thread = (tid) => {
  if (!state.threads[tid]) state.threads[tid] = { seen: {}, auto: null }
  return state.threads[tid]
}

var relTime = (ts) => {
  var s = Math.max(0, Math.floor(Date.now() / 1000 - Number(ts)))
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.floor(s / 60)} min`
  if (s < 86400) return `${Math.floor(s / 3600)} h`
  return `${Math.floor(s / 86400)} días`
}

var listaPosts = (posts, th) => posts.slice(0, 8).map((p, i) => {
  var edad = p.takenAt ? `hace ${relTime(p.takenAt)}` : 'sin fecha'
  var flags = [p.hasLiked ? '❤️' : '', th.seen[p.mediaId] ? '💬' : ''].filter(Boolean).join('')
  var cap = p.caption ? ` — ${String(p.caption).slice(0, 45)}${String(p.caption).length > 45 ? '…' : ''}` : ''
  return `${i + 1}) ${edad} ${flags}${cap}`.trimEnd()
}).join('\n')

function summarize(res) {
  var parts = []
  parts.push(res.likes.length
    ? `🍟 ${res.likes.length} like${res.likes.length > 1 ? 's' : ''}: ${res.likes.map((u) => '@' + u).join(', ')}`
    : '🍟 0 likes')
  if (res.wantedText) parts.push(res.comments.length ? `🍟 ${res.comments.length} com: ${res.comments.map((u) => '@' + u).join(', ')}` : '🍟 0 com')
  if (res.fails.length) parts.push(`🍟 ${res.fails.length} mal: ${res.fails.slice(0, 3).join(' | ')}`)
  return parts.join('\n')
}

async function interact(tid, { users = [], text = null, announce = false, postNo = null } = {}, client, log) {
  var th = thread(tid)
  var res = { likes: [], comments: [], fails: [], candidates: 0, wantedText: Boolean(text), postNo, list: [] }
  let candidates = []

  if (users.length) {
    for (var u of users) {
      try {
        var posts = await client.getUserProfilePosts(u, { first: 12 })
        var ordered = posts.slice().sort((a, b) => (b.takenAt || 0) - (a.takenAt || 0))
        res.list.push({ user: u, posts: ordered })
        log(`🍟 @${u} ${posts.length}`)
        if (postNo) {
          var pick = ordered[postNo - 1]
          if (!pick) res.fails.push(`@${u} #${postNo} (${ordered.length})`)
          else candidates.push(pick)
        } else {
          var pend = ordered
            .filter((p) => !p.hasLiked && !th.seen[p.mediaId])
            .slice(0, MAX_PER_PASS)
          candidates.push(...pend)
        }
      } catch (e) {
        res.fails.push(`@${u}: ${String(e && e.message).slice(0, 80)}`)
      }
    }
  } else {
    var feed = await client.getHomeFeed({ first: 12 })
    candidates = feed.filter((p) => {
      if (p.hasLiked) return false
      if (th.seen[p.mediaId]) return false
      if (p.takenAt && (Date.now() / 1000 - Number(p.takenAt)) * 1000 > FRESH_WINDOW_MS) return false
      return true
    }).slice(0, MAX_PER_PASS)
  }
  res.candidates = candidates.length

  for (var post of candidates) {
    try {
      await client.likeFeedMedia(post.mediaId, { containerModule: users.length ? 'single_post' : 'feed_timeline' })
      res.likes.push(post.username || post.ownerPk)
      if (text) {
        await client.commentOnMedia(post.mediaId, text)
        res.comments.push(post.username || post.ownerPk)
      }
    } catch (e) {
      res.fails.push(`${post.username || post.ownerPk}: ${String(e && e.message).slice(0, 80)}`)
      log('🍟 fallo', post.mediaId, e && e.message)
    }
    th.seen[post.mediaId] = Date.now()
    await new Promise((r) => setTimeout(r, ACTION_DELAY_MS))
  }

  if (announce) await client.sendText(summarize(res), { threadIgid: tid })
  return res
}

function scheduleAuto(tid, { client, log, announce = false } = {}) {
  var th = thread(tid)
  if (!th.auto) return
  var t = timers.get(tid)
  if (t) clearTimeout(t)
  var minutes = Math.max(MIN_MINUTES, Number(th.auto.minutes) || DEFAULT_MINUTES)
  th.auto.minutes = minutes
  timers.set(tid, setTimeout(async () => {
    var cur = state.threads[tid]
    if (!cur || !cur.auto) { timers.delete(tid); return }
    try {
      await interact(tid, { users: cur.auto.users || [], text: cur.auto.text || null, announce: true }, client, log)
    } finally {
      var again = state.threads[tid]
      if (again && again.auto) scheduleAuto(tid, { client, log })
    }
  }, minutes * 60 * 1000))
  if (announce) {
    var a = th.auto
    var quien = (a.users && a.users.length) ? a.users.map((u) => '@' + u).join(' ') : 'feed'
    var extra = a.text ? ` + "${a.text}"` : ''
    client.sendText(`🍟 auto ${quien}${extra} cada ${minutes}m`, { threadIgid: tid })
  }
}

var stopAuto = (tid) => {
  var t = timers.get(tid)
  if (t) { clearTimeout(t); timers.delete(tid) }
  thread(tid).auto = null
}

let rearmed = false

let handler = async (m, { cnf, args, cmd, client, log }) => {
  var tid = m.threadIgid
  if (!tid) return
  var sender = (m.from && (m.from.username || m.from.fullName || m.from.userId)) || ''
  var argv = (args.argv || []).map((s) => String(s).trim()).filter(Boolean)

  if (argv[0] && /^(stop|off|parar)$/i.test(argv[0])) {
    stopAuto(tid)
    return cnf.sendMessage(tid, { text: `🍟 auto off${sender ? ` (${sender})` : ''}` }, { quoted: m })
  }

  if (argv[0] && /^(auto|watch|on)$/i.test(argv[0])) {
    var users = []
    var mins = []
    var textTokens = []
    for (var tok of argv.slice(1)) {
      if (/^@/.test(tok)) users.push(cleanUsername(tok).toLowerCase())
      else if (/^\d{1,3}$/.test(tok)) mins.push(Number(tok))
      else textTokens.push(tok)
    }
    var th = thread(tid)
    th.auto = { users, text: textTokens.length ? textTokens.join(' ').slice(0, 200) : null, minutes: mins.length ? mins[0] : DEFAULT_MINUTES }
    scheduleAuto(tid, { client, log, announce: true })
    return
  }

  var users = []
  let postNo = null
  var textTokens = []
  for (var tok of argv) {
    if (/^@/.test(tok)) { users.push(cleanUsername(tok).toLowerCase()); continue }
    if (postNo === null && users.length && /^\d{1,2}$/.test(tok)) { postNo = Math.max(1, Math.min(12, Number(tok))); continue }
    if (tok === '|' || tok === '·') continue
    textTokens.push(tok)
  }
  var text = textTokens.length ? textTokens.join(' ').slice(0, 200) : null
  var res = await interact(tid, { users, text, postNo, announce: false }, client, log)

  if (users.length) {
    var th = thread(tid)
    var listBlock = (res.list || []).map(({ user, posts }) =>
      `\n🍟 @${user}\n${listaPosts(posts, th)}`).join('\n')

    if (postNo) {
      if (!res.likes.length && !res.comments.length) {
        return cnf.sendMessage(tid, { text: `🍟 ${res.fails.map((f) => `• ${f}`).join('\n')}${listBlock}` }, { quoted: m })
      }
      let out = ''
      if (res.likes.length) out += `🍟 like #${postNo} ${res.likes.map((u) => '@' + u).join(', ')}\n`
      if (res.comments.length) out += `🍟 com "${text}" #${postNo} ${res.comments.map((u) => '@' + u).join(', ')}\n`
      if (res.fails.length) out += `🍟 ${res.fails.map((f) => `• ${f}`).join('\n')}\n`
      out += `🍟 !nuevos @${users[0]} ${postNo} texto`
      await cnf.sendMessage(tid, { text: out }, { quoted: m })
      return cnf.sendMessage(tid, { react: { text: res.fails.length ? '🚩' : '✅', key: { id: m.id } } })
    }

    if (!res.candidates) {
      if (res.fails.length) {
        return cnf.sendMessage(tid, { text: `🍟 ${res.fails.map((f) => `• ${f}`).join('\n')}` }, { quoted: m })
      }
      return cnf.sendMessage(tid, { text: `🍟 nada nuevo ${users.map((u) => '@' + u).join(', ')}\n${listBlock}\n🍟 !nuevos @${users[0]} 1 texto` }, { quoted: m })
    }
    await cnf.sendMessage(tid, { text: `${summarize(res)}${listBlock}\n🍟 !nuevos @${users[0]} 1 texto` }, { quoted: m })
    return cnf.sendMessage(tid, { react: { text: res.fails.length ? '⚠️' : '✅', key: { id: m.id } } })
  }

  if (!res.candidates) {
    return cnf.sendMessage(tid, { text: '🍟 nada nuevo' }, { quoted: m })
  }
  await cnf.sendMessage(tid, { text: summarize(res) }, { quoted: m })
  return cnf.sendMessage(tid, { react: { text: res.fails.length ? '🚩' : '✅', key: { id: m.id } } })
}
handler.version = '1.2.0'
handler.command = ['!news']

handler.events = {
  tick: async (payload, { client, log }) => {
    if (rearmed) return
    rearmed = true
    for (var tid of Object.keys(state.threads)) {
      if (state.threads[tid] && state.threads[tid].auto) scheduleAuto(tid, { client, log })
    }
  },
}

export default handler
