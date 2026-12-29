import { cleanUsername } from './_util.js'

let handler = async (msg, { cnf, args, cmd, client, config, log }) => {
  if (cmd === '!rehistoria') {
    let userId = null
    let label = ''
    const arg = args.argv[0]
    if (arg) {
      const uname = cleanUsername(arg);
      userId = /^\d+$/.test(uname) ? uname : await client.getUserIdByUsername(uname)
      label = `@${uname}`
    } else {
      const tray = await client.getStoriesTray({ reason: 'web_home' })
      if (!tray.length) throw new Error('🚩 No hay historias');
      userId = tray[0].userId
      label = `@${tray[0].username || userId}`
    }

    let items = await client.getStoryItems(userId);
    if (!items.length) throw new Error(`🚩 ${label} no tiene historias`);
    const newest = items.reduce((a, b) => ((b.takenAt || 0) > (a.takenAt || 0) ? b : a), items[0])
    let markSeenDefault = config.get('markSeen', true)
    if (markSeenDefault) {
      await client.markStorySeen({
        reelId: userId,
        reelMediaId: newest.mediaId,
        reelMediaOwnerId: newest.ownerId || userId,
        reelMediaTakenAt: newest.takenAt || Math.floor(Date.now() / 1000),
      }).catch(() => {})
    }
    await client.likeStory(newest.mediaId)
    await cnf.sendMessage(msg.threadIgid, { react: { text: '❤️', key: { id: msg.id } } }).catch(() => {})
    return
  }

  let tray = await client.getStoriesTray({ reason: 'web_home' })
  if (!tray.length) return cnf.sendMessage(msg.threadIgid, { text: '🚩 No hay nadie con Historias' })
  const lines = tray.map((t, i) => `🚩 ${i + 1}. @${t.username || t.userId}${t.seen ? ' (vista)' : ' (nueva)'}`)
  await cnf.sendMessage(msg.threadIgid, { text: `🚩 Historias (${tray.length}):\n${lines.join('\n')}\n\n🍟 Da corazón con: !rehistoria @usuario` })
}
handler.version = '3.0.0'
handler.command = ['!historias', '!rehistoria']
export default handler
