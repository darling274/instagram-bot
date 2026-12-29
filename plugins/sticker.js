// sendMessage Type : Sticker
let handler = async (msg, { cnf, args }) => {
await cnf.replySticker(args.text)
}
handler.version = '3.1.0'
handler.command = ['!sticker']
export default handler
