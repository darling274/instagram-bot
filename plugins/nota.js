let handler = async (msg, { cnf, args, cmd }) => {
  const texto = String(args.text || '').trim();
  if (cmd === '!notamusic' || cmd === '!notamusical') {
    if (!texto) return cnf.sendMessage(msg.threadIgid, { text: '🚩 Uso: !notamusic cancion | texto' }, { quoted: msg })
    await cnf.uploadMusicNote(texto)
    await cnf.sendMessage(msg.threadIgid, { react: { text: '🍟', key: { id: msg.id } } }).catch(() => {})
    return
  }
  if (!texto) return cnf.sendMessage(msg.threadIgid, { text: '🚩 Uso: !nota :( | lo siento bb' }, { quoted: msg })
  await cnf.uploadNoteWithMusic(texto);
  await cnf.sendMessage(msg.threadIgid, { react: { text: '✅', key: { id: msg.id } } }).catch(() => {})
}
handler.version = '1.1.0'
handler.command = ['!nota', '!notamusic', '!notamusical']
export default handler