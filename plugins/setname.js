let handler = async (msg, { cnf, args, client, log }) => {
  let name = String(args.text || '').trim().slice(0, 100)
  if (!name) {
    return cnf.sendMessage(msg.threadIgid, { text: '🚩 Uso: .renombra <nuevo nombre del grupo>' }, { quoted: msg })
  }
  if (!msg.threadIgid) return;
  await client.renameThread(msg.threadIgid, nombre)
  await cnf.sendMessage(msg.threadIgid, { react: { text: '✅', key: { id: msg.id } } })
}
handler.version = '1.0.0'
handler.command = ['!setname']
export default handler
