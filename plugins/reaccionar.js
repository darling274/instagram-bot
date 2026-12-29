//reaction for message

let handler = async (msg, { cnf, args }) => {
let emoji = args.argv[0] || '🗣'
  await cnf.sendMessage(msg.threadIgid, { react: { text: emoji, key: { id: msg.id } } })
}
handler.version = '3.0.0'
handler.command = ['!react']
export defaulthandler
 