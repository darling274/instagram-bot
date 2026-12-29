async function sendMessage(client, jid, content, { quoted } = {}) {
  if (!jid) return null
  if (!content || typeof content !== 'object') return null
  var opts = { threadIgid: jid }
  var replyToMessageId = (quoted && quoted.id) || null
  var filename = content.filename
  var mimeType = content.mimeType
  if (content.mentionAll !== undefined) return client.mentionAll(content.mentionAll, { ...opts, replyToMessageId })
  if (content.askMetaAI) return client.askMetaAI(content.askMetaAI, { ...opts, replyToMessageId })
  if (content.text !== undefined) return client.sendText(content.text, { ...opts, replyToMessageId, mentions: content.mentions || null })
  if (content.image && content.viewOnce) return client.sendViewOncePhoto(content.image, { ...opts, filename, mimeType, viewMode: content.viewMode })
  if (content.image) return client.sendImage(content.image, { ...opts, filename, mimeType })
  if (content.video) return client.sendVideo(content.video, { ...opts, filename, mimeType })
  if (content.audio) {
    var audioExtra = {}
    if (content.amplitudes) audioExtra.amplitudes = content.amplitudes
    if (content.samplingFreq) audioExtra.samplingFreq = content.samplingFreq
    return client.sendAudio(content.audio, { ...opts, filename, mimeType, ...audioExtra })
  }
  if (content.sticker) return client.sendSticker(content.sticker, { ...opts, replyToMessageId })
  if (content.gif) return client.sendGif(content.gif, { ...opts, replyToMessageId })
  if (content.gifUrl) return client.sendGifByUrl(content.gifUrl, { ...opts, replyToMessageId })
  if (content.music) return client.sendMusic(content.music, { ...opts, replyToMessageId })
  if (content.reel) {
    var id = /instagram\.com/.test(content.reel) ? await client.getMediaIdFromUrl(content.reel) : content.reel
    return client.sendReel(id, { ...opts, text: content.caption || null })
  }
  if (content.react) return client.sendReaction(content.react.text, content.react.key.id, opts)
}

export { sendMessage }
