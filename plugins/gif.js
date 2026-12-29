import { isUrl } from './_util.js'

function directUrl(url) {
  const g = /giphy\.com\/(?:gifs|media|embed)\/(?:[\w-]*-)?([A-Za-z0-9]+)(?:[\/?#]|$)/.exec(url);
  if (g) return `https://media.giphy.com/media/${g[1]}/giphy.mp4`;
  return url.replace(/\.gif(\?.*)?$/i, '.mp4');
}

let handler = async (msg, { cnf, args, log }) => {
  const url = (args.argv.find((a) => isUrl(a)) || '').trim()
  if (!url) {
    await cnf.replyGif(args.text)
    return
  }
  const direct = directUrl(url)
  try {
    await cnf.replyGif(direct)
    return
  } catch (e) {
  }
  const res = await fetch(direct, { redirect: 'follow' })
  const buf = Buffer.from(await res.arrayBuffer());
  await cnf.sendMessage(msg.threadIgid, { video: buf, filename: 'giphy.mp4', mimeType: 'video/mp4' });
}
handler.version = '1.3.0'
handler.command = ['!gif']
export default handler
