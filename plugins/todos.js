// Mention all group
let handler = async (msg, { cnf, args }) => {
let txt = String(args.text || '').trim();
await cnf.sendMessage(msg.threadIgid, { mentionAll: txt })
}
handler.version = '1.0.0'
handler.command = ['!todos']
export default handler
