var IMAGE = 'https://raw.githubusercontent.com/IrokzDal/data/main/1796273441012.jpeg'
var FOOTER_TEXT = '𝅭  ⎯⎯ㅤִㅤ୭ 🐾 ৎㅤִ  ⎯⎯   𝅭'

let handler = async (m, { cnf, commands }) => {
  var E = (a, b) => [`꒰⑅ ⸝⸝⸝꒱   ׅ    𝆬    ${a}͚    ❀◌`, `꒰⑅ ⸝⸝⸝꒱   ׅ    𝆬    ${b}͚    ❀◌`]
  var categories = [
    { title: 'M⍺ıⴖ', emojis: E('🍪', '🧇'), cmds: ['!menu', '!ping', '!hora', '!plugins'] },
    { title: 'D𝗈ⴍⴖl𝗈⍺𝖽ᧉꭇ', emojis: E('🍚', '🍙'), cmds: ['!play', '!playmp3', '!playmp4', '!cancion', '!yta', '!ytmp3', '!ytv', '!ytmp4'] },
    { title: 'Iⴖᴛᴇꭇ⍺ᴄꭑıᴇᴖᴛ𝗈', emojis: E('💋', '🌹'), cmds: ['!kiss', '!beso', '!sticker', '!gif', '!robar', '!vistaunica'] },
    { title: 'Ll⍺ო⍺ᖙ⍺ꭆ', emojis: E('📞', '📴'), cmds: ['!llamada', '!playcall', '!colgar', '!llamadas'] },
    { title: 'N𝗈ᴛ⍺ꭆ', emojis: E('🫘', '🍡'), cmds: ['!nota', '!notamusic'] },
    { title: 'Gꭇ𝗎ⲣ𝗈', emojis: E('🍥', '🥠'), cmds: ['!metaai', '!todos'] },
    { title: 'A𝖼𝖼ı𝗈ⴖᧉ𝗌', emojis: E('🫘', '🍡'), cmds: ['!mencionar', '!reacciona', '!historias', '!rehistoria', '!nuevos'] },
    { title: 'Uᴛılᴉ𝖽⍺𝖽ᧉꭇ', emojis: E('🔓', '🧩'), cmds: ['!descrypt', '!renombra'] },
  ]
  var others = { title: 'Oᴛꭇ𝗈𝗌', emojis: ['🎋', '🎋'] }
  var f = m.from || {}
  var name = f.fullName || f.username || 'darling'
  var cmds = [...commands.keys()].filter((c) => c !== '!help')
  var listed = new Set(['!ayuda', '!play'])
  var out = `ׅ   ׂ   ⸼ *⍵ᧉlc𝗈ოᧉ t𝗈 ოᧉ𝗇u*  ೕ  ֵ  ۫
⊹𓂃   ׄ     ꒰ ୨  ꨄ  ୧ ꒱   ׅ     𓂃⊹ׄ𓂃

* ㅤ𑜦 ㅤ🧁 ㅤ─ *𝗎𝗌𝗎⍺ꭇı𝗈* ⦂ ${name}
* ㅤ𑜦 ㅤ🥪 ㅤ─ *𝖼𝗆𝖽𝗌* ⦂ ${cmds.length}

︶𝄄۪︶۫۫︶𝄄۫︶  ୨୧  ︶۫𝄄︶۫۫︶۪۫𝄄︶۫\n\n`

  for (var cat of categories) {
    var hits = cat.cmds.filter((c) => cmds.includes(c))
    cat.cmds.forEach((c) => listed.add(c))
    if (!hits.length) continue
    out += `㋼        *${cat.title}*      ҂\n\n`
    hits.forEach((c, i) => { out += `  ${cat.emojis[i % 2]}   ${c}\n` })
    out += '\n'
  }

  var rest = cmds.filter((c) => !listed.has(c)).sort()
  if (rest.length) {
    out += `㋼        *${others.title}*      ҂\n\n`
    rest.forEach((c, i) => { out += `  ${others.emojis[i % 2]}   ${c}\n` })
    out += '\n'
  }

  await cnf.sendMessage(m.threadIgid, { text: out + FOOTER_TEXT }, { quoted: m })
  if (IMAGE) await cnf.sendMessage(m.threadIgid, { image: IMAGE }).catch(() => {})
}

handler.version = '3.0.0'
handler.command = ['!menu', '!help', '!ayuda']

export default handler
