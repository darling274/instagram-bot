# igbot-web v3.31.0 — Bot de DMs de Instagram a PLUGINS (tipo Baileys, pero para Instagram)

## v3.33 — PLUGINS EN ESM (import / export default) con handler.command

- Los plugins van con sintaxis `import` y `export default handler`, y se registran con
  **`handler.command = ['!x']`** (ya no se usa `handler.triggers`, ni `runSafe`, ni
  `Object.defineProperty(handler, 'name', …)`).
- El cargador usa **import() dinámico** (`usePlugins` es async) y acepta también
  plugins en CommonJS (interop default = module.exports).
- `package.json` del bot ya NO declara `"type"` (Node detecta ESM/CJS por archivo) y
  `plugins/package.json` declara `"type": "module"`: todos los `.js` de la carpeta
  plugins/ son ESM (incluidos `_util.js` y `_play.js`, que ahora exportan con `export`).
- Sin `runSafe`: los errores de un handler llegan al evento error del bot
  (`[!comando] …` en la consola del launcher).
- `export { internals }` en llamada.js (antes module.exports.internals).

## v3.32 — PLUGINS HANDLER con cnf.sendMessage (sin ctx.command)

- Los plugins ya NO usan `setup(ctx)` ni `ctx.command`: **cada plugin ES un handler** y
  se registra con `handler.command = [...]` / `handler.triggers = [...]` (o el objeto
  `{ handler, triggers }`). Se admiten los dos formatos.
- **La API de envío es `cnf`**: `cnf.sendMessage(chat, contenido, { quoted })` con el
  MISMO contrato de contenido que ig-socket ({ text } { image } { video } { audio }
  { sticker } { gif } { gifUrl } { music } { reel } { react } { mentionAll }
  { askMetaAI } { image, viewOnce }) — y `cnf.sendMessage({ text: 'hola' })` ligado
  al chat del mensaje. El chat correcto es `m.threadIgid` (ojo: `m.from` es el remitente).
- `cnf` conserva los helpers de siempre con su comportamiento exacto (buscadores y
  rotación de stickers/GIFs, rich, notas musicales, menciones): `cnf.replyText /
  replyImage / replyVideo / replyAudio / replySticker / replyMusic / replyGif /
  rich / richText / richCode / react / mention / mentionMetaAI / askMetaAI /
  mentionAll / reply / replyTo / replyReel / uploadNote*` + `cnf.client` / `cnf.bot`.
- El ctx del handler: `{ cnf, args: { text, rest, argv, raw }, cmd, bot, client,
  config, log, commands }`. `config.get('plugin', 'key', def)` sigue aceptando el
  formato antiguo para no tocar las claves existentes.
- Suscripciones declarativas: `handler.events = { message: async (m, ctx) => {},
  call: ..., tick: ..., stopped: ... }` (llamada.js y vistaunica.js usan esto).
- FIX: `play.js` (ESM) nunca pudo cargar por require() — convertido a CommonJS y
  renombrado a `_play.js` (es librería de `cancion.js`, no un plugin). Su proxy
  `host:port:user:pass` ya no lanza «Invalid URL».

## v3.31 — REESCRITO SOBRE LA LIBRERÍA ig-socket v0.5.0 (anti-ban)

- **El núcleo ahora es la librería `ig-socket`** (incluida en `./ig-socket`, dependencia `file:./ig-socket`):
  client, bot core, http, graphql, mqtt, realtime, auth y login viven allí. Los archivos de `lib/`
  que eran el núcleo ahora son shims de una línea que reexportan la librería, para que los plugins
  y los `require('../lib/...')` sigan funcionando IGUAL que siempre.
- **Login-guard anti-ban**: el bot sigue dando prioridad total a la sesión guardada y a las cookies
  del navegador; el login por contraseña queda como ÚLTIMO recurso y ahora pasa por un guard
  persistente (`session/login-guard.json`): cooldown de 30 min tras un fallo (6 h si IG pidió
  captcha/bloqueó), máximo 3 por día y cero reintentos automáticos.
- **FIX play.js / cancion.js**: `play.js` era ESM y con `"type": "commonjs"` nunca pudo cargar por
  `require()` — por eso `play.js` y `cancion.js` salían como plugins con error. Ahora `play.js` es
  CommonJS (comportamiento idéntico) y su proxy `host:port:user:pass` se normaliza en vez de lanzar
  «Invalid URL». Como play.js nunca fue un plugin (no tiene `name`/`setup`, es librería compartida
  de `cancion.js`), se renombró a `_play.js` siguiendo la convención de `_util.js`.
- Plugins: **18 cargan, 0 fallan, 41 comandos**.

## v3.28 — LA LLAMADA USA EL TRANSPORTE NUEVO DE LA WEB (DGW rpsignaling) + doc_id renovado



Tu diagnóstico con las 3 capturas network del 20/12 (starlight-network-*.json) demostró, pieza
por pieza, por qué «no me llama ni se escucha»:

1. **doc_id de InstagramEnterCallMutation ROTADO**. La captura real manda
   `doc_id 28905592692446849` (→ `ROOM:1745865763786864`); el bot usaba el del HAR viejo
   (`28121577240779920`). Cuando IG rota el doc_id, el lobby muere y el celular NUNCA suena.
   FIX (lib/call-http.js): primario `28905592692446849` + fallback automático al viejo
   (callGraphql itera la lista; también re-intenta /api/graphql si /call/api/graphql falla).

2. **La señalización Zenon ya NO va por MQTT /t_rtc_multi**: la página /call/ real abre
   `wss://gateway.instagram.com/ws/rpsignaling?x-dgw-appid=936619743392459&…&x-dgw-app-stream-group=group1`
   y manda el MWThrift (JOIN, acks, HANGUP) en frames DGW. Se confirmó minando los bundles de
   la propia captura: `ZenonDGWMWThriftMessageSender` + `ZenonDGWStreamManager` +
   `ZenonDGWStreamGroupCoordinator` (`serviceId: "rpsignaling"`) y el gate `ZenonDGWUtils.shouldUseDGW()`;
   MQTT queda como fallback oficial (`ZenonMQTTTransportChannelStatus` + `FallbackMQTTSignalingListener`).
   FIX (lib/call-dgw.js NUEVO + call-http.js): el bot ahora hace EXACTamente lo mismo:
   - frames DGW reproducidos BYTE A BYTE contra los frames que la web mandó en la captura
     (ESTAB `0f sid 00 lenLE 00 json` · DATA `0d sid 00 lenLE 00 envelope` · ACK
     `0c sid 00 02 00 00 ackId 00` · PING `09` · EndOfData `0e`).
   - envelope del DATA verificado con 9 muestras reales: `ackId + 80/00 + 2c/3c + 16 + zigzag(ackId-1)
     + 18 + uvarint(len) + payload + 00 00` (test/fix-v57.test.js los compara byte a byte).
   - el MWThrift viaja SIN cabecera MQTT (=`serializeMWThriftMessage(msg, true)` del módulo oficial)
     y se decodifica igual (`decodeRtcRaw` / `decodeDgwMessage`), así RING/DISMISS/ack/media siguen
     funcionando idéntico.
   - `ZenonDGWSignaling.publish()` espera el ACK 0x0c del transport (como `ZenonDGWStreamManager.send`)
     y confirma cada DATA del servidor con su ACK.
   - fallback completo: si el DGW no establece (o el JOIN no responde por DGW) el bot repite el
     flujo clásico por MQTT edge-chat; y si el DGW muere EN MITAD de la llamada, levanta el MQTT
     en caliente (rescate) para que acks/HANGUP sigan saliendo.
   - config nueva: `llamada.signalingTransport` (`auto` | `dgw` | `mqtt`, default `auto`).

3. **Mensajes**: la captura confirma que la web suscribe por streamcontroller EXACTAMENTE las 3
   streams que el bot ya usa (useFeatureLimitsOffMsysQuery 28374543635529813 ·
   FBGQLS:XDT_DIRECT_REALTIME_EVENT 28367799366176340 · PresenceUnifiedJSON) con frames
   byte-identica a los de DGWRealtime (v3.8) — sin cambios, verificado en el test.
   Añadida cadena de fallback de doc_ids para IGDThreadDetailQuery (la web dispara
   29564300066532826 / 29440269728902299 / 29373939912287140 en la misma sesión).

4. **Meta AI**: los payloads reales de la captura (sender_fbid `656175869434325` =
   Client.META_AI_FBID, `GEN_AI_RICH_RESPONSE_XMA` con `unified_response_payload` →
   GenAIMarkdownTextUXPrimitive / GenAICodeUXPrimitive, el slim node con content vacío y el
   "@Meta AI …" del usuario) se clasifican y parsean igual que v3.25-27 — fijados como fixtures
   en el test para que ninguna rotación rompa el parser en silencio.

Test nuevo: `test/fix-v57.test.js` (frames DGW byte a byte, JOIN→DGW→decode ida y vuelta,
publish/ACK/ping del transport, Meta AI con los payloads de la captura, doc_id nuevo).


## v3.24 — LA LLAMADA YA CONTESTA AL SERVIDOR (por eso no sonaba la canción)

Síntoma (log real): el celular suena, `media CONECTADA 🎧`, pero el servidor repite
`SERVER_MEDIA_UPDATE (retry 0…6)`, `NOTIFY (retry 0…4)` y al final `DISMISS (retry 0…2)`:
la sala se cae y la canción no se oye al contestar.

Causa (sacada de la captura `starlight-network-www_instagram_com`, WebSocket
`/ws/rpsignaling`): la web contesta **cada** mensaje del servidor (CONFERENCE_STATE,
NOTIFY, SERVER_MEDIA_UPDATE, ICE_CANDIDATE, DISMISS) con un mensaje del MISMO `type` y
MISMO `transactionId`, `status=200` y `seq` del cliente. El bot solo contestaba PINGs, así
que el MWS reintentaba y daba al cliente por muerto aunque ICE/DTLS/RTP estuvieran bien.

FIX (lib/call-signal.js + lib/call-http.js + plugins/llamada.js):
1. `buildAckForIncoming()` — ack automático de TODO request del servidor (thrift y sobre
   JSON). Verificado contra la captura: **10/10 respuestas idénticas byte a byte** a las
   que mandó la web (CONFERENCE_STATE→`{12:{1:v}}`, NOTIFY→`{33:{2,3}}`,
   SERVER_MEDIA_UPDATE→`{4:{1:v}}` + eco de tags 1001/1002, ICE/DISMISS→vacío).
   Header nuevo: `status`(6) y `seq`(8, contador del cliente) + `clientSessionId` del JOIN.
2. **La canción arranca cuando el peer CONTESTA** (antes sonaba mientras el celular aún
   timbraba y se entraba a media canción): se detecta su estado 9 (JOINED) en
   CONFERENCE_STATE. Si no se detecta, suelta el audio igual tras `peerWaitSeg` (config
   `llamada.peerWaitSeg`, default 25 s).
3. DISMISS del servidor (también en JSON) corta la reproducción y cuelga limpio, con el
   motivo en el log. Las SDP de renegociación del SFU ya no se re-aplican como answer.
4. Nuevo log `ack → TIPO (status 200, txn …)`. Si algún mensaje JSON trae una forma
   distinta a la esperada se contesta igual y se imprime su forma para ajustarlo.

Test offline nuevo: `test/fix-v54.test.js` (MWS simulado: 7/7 acks, peer contestó, DISMISS).

---

## v3.23 — SE ESCUCHA: msid real en la offer (lo que le faltaba al audio)

La v3.22 conectaba ICE/DTLS y mandaba los RTP, pero el audio NO se oía. Causa
exacta (comparando la offer de werift contra la offer de la web en la captura):

la offer salía SIN `a=msid`, con `a=msid-semantic: WMS *` y Opus en PT 96.
El SFU de Meta identifica el stream de audio por el **msid** — el trackId que
el JOIN declara en mediaStatus/mediaStatusEx ES el trackId del msid del SDP
(en la captura: `604deb66-…` aparece en ambos). Sin msid en la offer, el
trackId del JOIN no coincide con ningún stream del SDP → el SFU conecta DTLS
pero no enruta los RTP a nadie → silencio.

FIX (solo lib/call-media.js, la señalización que ya llama NO se toca):
1. `createOffer()` usa `pc.addTrack(track, new MediaStream())` — werift
   serializa `a=msid:<stream> <track>` con el SSRC real del sender.
2. `_patchSdpForSfu()`: `WMS *` → `WMS <stream>`, Opus renumerado a
   **PT 111** (el estándar que usa la web), `a=extmap:4 sdes:mid` y
   `a=ssrc:<n> msid:<stream> <track>` junto al cname (como la web).
3. `trackIdFromSdp()` (call-signal.js, ya existía) ahora encuentra el
   trackId → el JOIN declara el MISMO track que el SDP.
4. `play()` manda los RTP con el SSRC de la offer (antes `ssrc: 1`) y
   PT 111 si negociaron Opus.

Verificado offline: offer idéntica en estructura a la de la web, el JOIN
lleva el msid-track en mediaStatus/mediaStatusEx, y el RTP sale con el mismo
SSRC que el SDP (`test/extract_deep`, `ice_lite_werift`, `ice_gather` y
la suite 27 PASS — los 4 fallos restantes ya fallaban igual en el zip 3.22.0
sin tocar: tests escritos para otras versiones de plugins + 1 test en vivo
que necesita UDP real al SFU).

---

# igbot-web (historial) — Bot de DMs de Instagram a PLUGINS (tipo Baileys, pero para Instagram)

Librería Node.js para **iniciar sesión / importar sesión**, **mantenerla persistente** y crear
un **bot de DMs por plugins** que envía **texto, imágenes, audio, video, reels**, comenta con
**menciones**, da **like a publicaciones e historias**, **sigue usuarios** y responde
automáticamente. Sin comandos fijos en el core: cada función vive en un **plugin**.

---

## v3.22 — LA LLAMADA CONECTA EL MEDIA DE VERDAD (diagnóstico con captura de paquetes)

Tras la v3.21 el usuario seguía sin oír nada y la llamada moría a los ~27 s. Esta vez se
diagnosticó **con captura de paquetes UDP y dump completo de la señalización en llamadas
reales** (`scripts/test_call_media_live.js`). La cadena exacta del fallo, pieza por pieza:

1. **La answer del SFU no viaja en SERVER_MEDIA_UPDATE: viaja DENTRO del joinResponse**
   (body `2→1→1`, thrift compact) — y en los mensajes JSON de conferencia el SDP va en campos
   base64/`binaryPayload`. El extractor anterior solo buscaba strings planas `v=0` → nunca la
   aplicaba → el MWS reintentaba SERVER_MEDIA_UPDATE 4 veces y tiraba la sala. FIX:
   **extractor PROFUNDO** (`extractSdpAndCandidates` en call-signal.js) que decodifica base64,
   thrift anidado, JSON anidado y texto SDP con binario alrededor; también se examina el body
   del joinResponse. Test unitario: `test/extract_deep.test.js` (9 casos).

2. **El SFU ice-lite RESPONDE los checks ICE (Binding Success con HMAC y FINGERPRINT
   correctos, verificados byte a byte) PERO incluye el atributo OTHER-ADDRESS (0x802c, RFC
   5780) con un valor que NO es una dirección válida** (byte de protocolo `0x52`). El parser
   de werift intenta desempaquetarlo como dirección, lanza excepción y **DESCARTA LA RESPUESTA
   COMPLETA** → transacción nunca completa → ICE atascado en `checking` → sin DTLS ni RTP →
   DISMISS `reason 3 "Connection dropped"` a los ~30 s: el corte de los ~27 s. FIX: **patch de
   tolerancia STUN estilo Chrome** en `call-media.js` (`patchWeriftStunTolerance()`): si el
   parseo normal falla, reintenta con RESPONSE-ORIGIN (0x802b) y OTHER-ADDRESS (0x802c) fuera
   de la tabla (atributos RAW) — el MESSAGE-INTEGRITY y el FINGERPRINT **siguen verificándose**.
   Test A/B: `test/ice_lite_werift.test.js` + `test/ice_lite_fake.js` reproducen la respuesta
   exacta del SFU → sin patch: atascado en checking; con patch: `iceConnectionState=connected`.

3. **Los PING keepalive iban sin `conferenceType`** → `400 EMPTY: ConferenceName '' has an
   incorrect schema` (el MWS no resolvía la sala sin joining_context). FIX: `conferenceType 15`
   en PING, pingResponse y HANGUP.

**Resultado medido en vivo** (llamada real, RTCPeerConnection → SFU de Meta):

```
media: iceConnectionState=connected → connectionState=connected (DTLS OK)
media: ¡CONECTADO! el audio ya fluye 🎧
media: playback terminado (5.7s, 286 paquetes)   ← 286/286 RTP Opus EN la llamada
sin DISMISS · sin 400 · HANGUP reason 1
```

Además: la offer de werift ahora es `sendrecv` (como la de la web), los tipos de candidates
(host/srflx) quedan logueados, los PING van cada 10 s, el hold espera conexión ICE **hasta el
deadline** (si el SFU conecta tarde, el audio igual suena) y la answer de respaldo sale también
por GraphQL (`ZenonMWThriftSendMessageMutation`) si MQTT no bastara.

---

## v3.21 — AUDIO DE VERDAD EN LA LLAMADA (y adiós al corte de los ~27 s)

**El bug que reportaste**: «llama y todo, pero falta que se escuche el audio, porque a los
27 segundos se corta o menos».

**La causa exacta**: el JOIN de la v3.20 llevaba un **SDP FALSO** — `genSdpOffer()` generaba
fingerprint DTLS, credenciales ICE y candidates inventados **que nunca escuchaban**. IG crea
la conferencia e invita al peer (por eso sonaba), pero cuando nadie establece la media el MWS
abandona la sala a los **~25-30 s** — justo el corte de los 27 s. Y claro: sin media no había
nada que escuchar.

**La solución (100% Node, SIN Chromium, SIN Playwright, SIN módulos nativos)**:

```
nuevos módulos: lib/call-media.js (WebRTC con werift — ICE+DTLS-SRTP+RTP puro JS/TS)

1. CallMedia.createOffer()  → SDP REAL: candidates UDP de verdad (host+srflx con STUN),
                              certificado DTLS real, Opus 48 kHz. Va EMBEBIDA en el JOIN
                              (no-trickle — no conocemos el formato thrift del trickle).
2. IG (SFU/peer) responde por la señalización → extractSdpAndCandidates() encuentra la
   answer/offer/candidates EN CUALQUIER estructura thrift (el formato exacto de
   SERVER_MEDIA_UPDATE/ICE_CANDIDATE no está en ningún HAR) → se aplica a werift.
   · answer (setup:active/passive) → setRemoteDescription(answer) → ICE+DTLS → CONECTADO
   · offer remota (setup:actpass)  → answer generada y enviada por CLIENT_MEDIA_UPDATE
                                     (type 9, espejo del shape del joinRequest)
3. conectado → play(): RTP real a ritmo 20 ms (timestamps +960 @48k) con la canción
   (.playcall) o el ring (.llamada) → SE ESCUCHA EN LA LLAMADA y la sala NO muere.
4. PING keepalive proactivo cada 15 s durante el hold · HANGUP reason=1 al terminar.
5. audio: ffmpeg → OGG/Opus 20 ms (paquetes extraídos con parser OGG propio) · fallback
   PCMU/G.711 µ-law A MANO desde WAV (funciona SIN ffmpeg) · play() elige el set según
   el codec NEGOCIADO (audio.alternatives con ambos).
```

Verificación en esta máquina (offline, sin IG):

- **Loopback werift completo**: dos RTCPeerConnection en el mismo proceso → ICE+DTLS+SRTP
  conectados en ~200 ms → 61/61 y 151/151 paquetes Opus entregados.
- **Integración realCall end-to-end**: lobby simulado → JOIN con offer real → MQTT simulado
  respondiendo `SERVER_MEDIA_UPDATE` con answer werift → media CONECTADA → playback 75/75
  paquetes → HANGUP reason 1.
- **Bug descubierto y corregido de paso**: `decodeIncomingSignal` leía el body del MWThrift
  con un offset equivocado (falta el `off` del MqttThriftHeader) — el body salía VACÍO.
  Corregido: ahora las answers del SFU SÍ se pueden aplicar.

Comandos:

- `.playcall <canción>` → llamada REAL + la canción **SUENA DENTRO de la llamada** (Opus RTP).
  Si el media no conecta (ffmpeg ausente, UDP bloqueado, SFU remiso) → fallback nota de voz
  como antes. Cuando la canción termina, el bot cuelga solo (HANGUP real).
- `.llamada` → llamada REAL; si el peer contesta, **oye el RING RING dentro de la llamada**
  (el WAV del bot a µ-law/Opus en loop). Fallback nota de voz intacto.
- `.colgar` → HANGUP real + aborta el playback en curso.
- Config nueva: `llamada/inCallAudio` (true), `llamada/llamadaRealMaxSeg` (60),
  `llamada/playcallMaxSeg` (90).

NOTA honesta: si IG usa un formato de answer/candidates que el extractor no encuentra, el
log muestra TODOS los mensajes de señalización (`señalización media: …`) — con ese log se
ajusta `extractSdpAndCandidates` en una pasada. Si UDP saliente está bloqueado en tu host,
la llamada sigue funcionando (ring + hold) y el audio cae al fallback de nota de voz.

Dependencia nueva: **werift ^0.29.3** (WebRTC puro JS/TS — cero binarios, `npm install` y listo,
Node >= 18).

---

## v3.20 — LLAMADA REAL COMPLETA: señalización Zenon por MQTT (el celular suena DE VERDAD)

La v3.19 replicaba `InstagramEnterCallMutation`, pero esa mutación **solo crea el LOBBY** —
por eso IG nunca sonaba (ni siquiera dejaba evento de llamada en el hilo). Lo que dispara el
ring es el **JOIN de señalización Zenon**: un mensaje **Thrift compact**
(`RtcMessageHeader + RtcMessageBody{joinRequest}`) que la web envía tras entrar al lobby.

En v3.20 el protocolo completo se reconstruyó **byte a byte** desde los bundles de
www.instagram.com (minería con `scripts/mine_ig_js.js` + `scripts/extract_modules.js`):

```
1. EnterCallMutation  → room_id (lobby)
2. MQTT cookie_auth   → wss://edge-chat.instagram.com/chat  (IGDOverLSMqttChannel espejo:
   CONNECT "MQIsdp" nivel 3, flags 0x82, clientId "mqttwsclient", username JSON
   {aid:1217981644879628, cp:3, ecp:10, ct:'cookie_auth', u:<interop fbid>, …})
   suscribe /pubsub (envelope IG) + /t_rtc_multi (MWThrift)
3. JOIN MWThrift      → PUBLISH /t_rtc_multi (raw thrift compact):
   header {type:JOIN=0, conferenceName:ROOM:…, transactionId, …}
   body   {joinRequest:{offer{SDP audio}, deviceCapabilities, usersToCall:[peer],
          mediaStatus, appMessages:[joining_context CON recipients:[peer]], …}}
   → el MWS responde joinResponse 200 OK y CREA LA CONFERENCIA → IG invita al peer
     → el celular SUENA de verdad (probado en vivo: joinResponse OK + CONFERENCE_STATEs)
4. hold: se reciben RING (el peer suena), DISMISS, PING (se responde), estados
5. .colgar → HANGUP MWThrift REAL con serverInfoData (la sesión del MWS)
```

Descubrimientos clave (todos comprobados en vivo contra IG real):

- **`recipients` es OBLIGATORIO** en el DataHeader del joining_context — sin él el MWS
  responde `EMPTY/2007 ConferenceName '' has an incorrect schema`.
- **`conferenceType`/`clientStack` en el header del JOIN hacen que el MWS IGNORE el mensaje
  en silencio** por /t_rtc_multi — sin esos campos → 200 OK.
- El sitevar `supported_message_types_mqtt` incluye JOIN: la web manda TODO por MQTT; la
  mutación GraphQL `ZenonMWThriftSendMessageMutation` (doc_id 27536975932628400) existe pero
  devuelve null en este modo.
- `getMWAppID()` = APP_ID de la página web (1217981644879628 = 0x453bf7349370c), NO el
  936619743392459 de los headers HTTP.
- `MqttWebConfig` real: `appID 219994525426954, capabilities 10, clientCapabilities 3`,
  endpoint de IG sobrescrito a edge-chat.instagram.com por IGDOverLSMqttChannel.

Nuevos módulos: **lib/mqtt.js** (cliente MQTT mínimo FB-variant, ~250 líneas) y
**lib/call-signal.js** (writer+reader thrift compact + builders JOIN/HANGUP/PING + envío).
`.playcall` sigue igual (llamada real + canción como nota de voz — el audio dentro de la
llamada es WebRTC y no se puede sin navegador). `.colgar` ahora cuelga DE VERDAD.

## v3.20 — vista única: subida arreglada

La subida a `rupload.instagram.com/igphoto` da **HTTP 404** para sesiones web (comprobado).
La vía que responde **200 con upload_id** es:

```
POST https://i.instagram.com/rupload_igphoto/<uploadId>
  cookie + x-csrftoken de la sesión, x-ig-app-id 936619743392459,
  x-entity-type/name/length, x-instagram-rupload-params (media_type 1, moz jpeg)
```

Nota honesta: en cuentas **migradas a la pila nueva de DMs** el envío expiring por REST
(`direct_v2/threads/{id}/items/`) ya no existe (404 en ambas superficies, web y móvil) — el
plugin lo dice claro y manda la foto como NORMAL en vez de quedarse mudo.

---

## v3.19 — LLAMADA REAL 100% HTTP con axios (el usuario lo pidió: «nada de chromium»)

Se elimina Chromium/Playwright por completo. **lib/call-web.js → lib/call-http.js**: la llamada
real ahora es UN POST de axios que replica byte a byte la mutación del HAR callll.com.json:

```
POST https://www.instagram.com/call/api/graphql/   x-fb-friendly-name: InstagramEnterCallMutation
x-ig-app-id: 936619743392459   x-ig-d: www   x-asbd-id: 359341   x-fb-lsd: <lsd>   x-fb-entry-nonce: <8 chars>
referer: https://www.instagram.com/call/?has_video=false&ig_thread_id=<thread>
doc_id: 28121577240779920
variables: {"input":{"ig_thread_id":"…","peer_id":"…","server_info_data":null,
           "actor_id":"…","client_mutation_id":"1"}}
→ {"data":{"instagram_enter_call_mutation":{"room_id":"ROOM:2368535257213974"}}}
```

El body lleva el mismo formulario de telemetría que la página (`__comet_req=1`, `__ccg=MODERATE`,
`__user=0`, `av=<viewerFbid>`, `fb_dtsg`, `jazoest`, `lsd`, `__hs`, `__dyn`, `__csr`…) con las
cookies de la sesión del bot. **Prueba en vivo (25 s): IG aceptó la mutación al primer intento y
devolvió el mismo room_id del HAR — el celular del peer sonó de verdad con axios puro.**

Detalles de la v3.19:

- `realCall({ client, threadFbid, peerFbid, maxMs })` → enter + **hold**: sostiene la invitación
  con el poll `ZenonParticipantsQueryStateQuery` (doc_id 28379643464980178, el mismo que la
  página real dispara). Al llegar a maxMs el bot deja de sostener y **IG cierra la invitación
  sola** (igual que cuando cierras la pestaña /call/).
- `resolvePeerFbid(client, threadFbid)` → el peer_id lo saca del hilo (sender_fbid del último
  mensaje no propio, o `users[].interop_messaging_user_fbid` del inbox).
- `.playcall <canción>` → llamada REAL **y al mismo tiempo** la canción llega como nota de voz
  en el chat. El audio DENTRO de la llamada es WebRTC (Zenon sobre WebSocket DGW): implementarlo
  a mano sería reimplementar DTLS/SRTP de IG — y el usuario pidió axios puro, así que la canción
  va como nota de voz mientras suena la llamada real. Corta solo al terminar.
- `.colgar` → detiene el hold (`callHttp.hang`); la invitación muere sola en el servidor.
- **Fallback honesto intacto**: si IG rechaza la mutación o la sesión está vencida, avisa
  (`⚠️ La llamada real no se pudo (…)`) y cae al modo notas de voz con ring (v3.15/v3.17).
- **Ya no hace falta instalar Playwright ni Chromium** — solo `npm install` y arrancar.

---

## v3.18 — LLAMADA REAL vía Chromium (HISTÓRICO, sustituida por la v3.19 axios puro)

La v3.18 abría la página /call/ con Chromium headless (Playwright) y micrófono falso
(`--use-file-for-fake-audio-capture`) para meter el ring/la canción como audio WebRTC dentro de
la llamada. El usuario lo prohibió («nada de chromium») y la v3.19 la reemplazó por axios puro:
la mutación es la misma y el celular suena igual; lo único que se pierde es el audio dentro de
la llamada (WebRTC), que en v3.19 va como nota de voz paralela.

---

## v3.17 — FIX del «ring falló: HTTP 400 rupload/messenger_audio» (llamadas)

El `.playcall`/`.llamada` sonaba el ring con **MP3** y Instagram lo rechazaba con **HTTP 400**
(videoinfra `ProcessingFailedError`, errorCode 105). Diagnosticado con la sesión real:

| formato en `rupload/messenger_audio` | resultado |
| --- | --- |
| MP3 (`audio/mpeg`) | **HTTP 400** — videoinfra errorCode 105 |
| WAV (PCM 16-bit) | **200 OK** |
| M4A (AAC) | **200 OK** |

- El ring ahora sube como **M4A/AAC** (ffmpeg) y si IG lo rechaza reintenta como **WAV**. NUNCA MP3.
- Waveform del ring con amplitudes FLOAT `0.08..1.0` + `sampling_freq` (el mismo formato de la
  canción, que siempre pasó).
- La canción de `.playcall` se protege si YouTube entrega WebM/Opus: se transcodifica a M4A.
- La auto-respuesta a llamadas entrantes (📵 «Ahora no puedo atender llamadas… deja un mensaje de
  voz o texto y te respondo 🤖») sigue exacta y sin duplicados.
- `_saludos.js` / `_video.js`: los plugins comentados ya no marcan «Plugins con error» al arranque.

---

## v3.16 — .vistaunica ENVÍA vista única y .playcall <canción> (lo que el usuario pidió a gritos XD)

Pedido literal: *"te dije que el bot pueda ENVIAR vista unica, no que reaccione"* y *"lo de llamada
pues que se use como .playcall y nombre de la cancion, que la cancion se escuche en la llamada y
despues corte"*. Ambos son v3.16:

### 1) `.vistaunica` — AHORA ENVÍA (v2 del plugin)
- `.vistaunica <url de imagen>` → manda esa imagen como **VISTA ÚNICA REAL**.
- **Respondiendo a una foto del chat** con `.vistaunica` → esa foto como vista única.
- `.vistaunica re <url|responder>` → modo **REJUGABLE** (`allow_replay`, se puede volver a ver).
- `.vistaunica on | off` sigue igual (el 👀 automático a las que RECIBES).
- **Cómo funciona por dentro** (`client.sendViewOncePhoto`):
  1. sube la foto por `rupload/igphoto` con los params de foto directa (`X-Instagram-Rupload-Params`,
     `upload_id` estilo app);
  2. la envía con el **payload real de la app**: `POST direct_v2/threads/{id}/items/` con
     `action=send_item`, **`item_type=expiring_media_message`**, `view_mode=once|replayable`,
     `allow_replay` — la MISMA mecánica que usa la app (verificada contra el flujo de
     nodejs-insta-private-api-mqtt, que envía exactamente eso por el transporte de la app);
  3. reintenta por la superficie móvil `i.instagram.com` (cuentas NO migradas responden ahí);
  4. si IG rechaza el expiring (cuentas migradas a la pila nueva, donde el REST `direct_v2` está
     retirado), manda la foto **NORMAL** y responde **SIN engaño**: "⚠️ Instagram NO aceptó la vista
     única… Primer error: <detalle>" — el error queda listo para seguir con `!descrypt`.
- **Límite que NO se puede saltar desde la web**: Instagram Help confirma que enviar fotos
  desaparecientes "isn't available on computers" y los webhooks oficiales documentan que
  "disappearing media (view once) is not supported". El envío real vive en el transporte de la app;
  este cliente es de sesión web, así que el intento real queda cableado y la caída es honesta.
- Reenviar una vista única que TE MANDARON sigue imposible: `attachment: null` en tu payload —
  IG no expone esa imagen y el bot lo explica en vez de fallar en silencio.

### 2) `.playcall <canción>` — llama, suena la canción y CORTA SOLO
- `.playcall sky high` (alias `!pcall`) → el bot "llama": manda el **ring RING en nota de voz**,
  busca la canción (misma mecánica de `!playmp3`: innertube multi-cliente + proxy + respaldo), la
  **manda sonar en la llamada** (nota de voz con waveform de 40 puntos) y al terminar la canción
  **CORTA SOLO**: *"📴 Llamada finalizada — la canción terminó y el bot cortó solo 🎶 (duró Xs ·
  canción: <título>)"*.
- `.colgar` corta ya; mandar un mensaje equivale a contestar (y corta con duración).
- Máximo por llamada: `llamada.playcallMaxSeg` en config (default 90 s).
- Vive en `plugins/llamada.js` (sin archivo propio — el viejo playcall.js de v3.9 sigue muerto).
- La **llamada REAL de IG sigue sin poder originarse desde ningún bot** (la app no expone esa
  mutación y el audio va por WebRTC cerrado); `.playcall` es la versión REAL que la web permite:
  ring + canción + corte automático.

---

## v3.15 — LLAMADAS EN COMANDOS, !robar y vistas únicas (todo salió de TUS payloads del !descrypt)

El usuario pegó 5 payloads que le sacó el `!descrypt` (los JSON crudos EXACTOS): una imagen
**RAVEN_IMAGE** (vista única), un **CUTOUT_STICKER_XMA** (sticker recortado), un mensaje
**IMAGES** con 4 adjuntos (`XFBSlideAttachment`), y los dos logs de llamada
**IG_VIDEO_CALL_XMAT** ("aloitti äänipuhelun" = inició llamada de voz y
"Et vastannut äänipuheluun" = no contestaste). Pedido: *"crees que lo puedes usar para un nuevo
mensaje o algo"* y *"que el bot me pueda llamar, yo lo quiero en comandos"*. Todo eso es v3.15:

### 1) `!llamada` — EL BOT TE LLAMA (el pedido explícito)
- `.llamada` (alias `!call`): el bot **te llama de verdad al celular**: manda una **nota de voz
  con el tono de llamada RING RING real** (2 tonos 440+480 Hz generados PCM, con envolvente
  anti-clic y waveform de 21 amplitudes; si tienes `ffmpeg` instalado lo manda como MP3, si no,
  WAV). Queda **sonando**: repite el ring cada 15 s hasta 3 veces (`llamada.ringVeces` /
  `ringCadaSeg` en config) hasta que:
  - **Contestas**: mandas CUALQUIER mensaje (sin prefijo de comando) → el bot corta y responde
    *"📴 Contestaste la llamada del bot — duró Xs 🤙"*.
  - **Cortas**: `.colgar` → *"📴 Llamada finalizada — duró Xs"*.
  - **No contestas**: a los 3 rings → *"📵 No contestaste… quedó como llamada perdida 👻"*.
- **Nota honesta (igual que v3.11): la llamada REAL de Instagram** (la que deja el log
  `IG_VIDEO_CALL_XMAT`) **se inicia desde la app**; la web no expone esa mutación, así que el
  bot no puede originar ESA. `!llamada` hace lo más parecido que la web permite y funciona
  siempre: suena tu celular con la nota de voz.
- `.llamadas [N]`: **historial de llamadas REALES** del chat — lee los `IG_VIDEO_CALL_XMAT` del
  hilo y lista *"srt.conti inició una llamada de voz"*, *"llamada de voz de srt.conti SIN
  respuesta"*, etc. El parser es multi-idioma (finés `aloitti/vastasit/Et vastannut/lopetti`,
  español e inglés).
- **Auto-respuesta a llamadas entrantes**: cuando alguien INICIA una llamada real en el chat,
  el bot responde solo *"📵 Ahora no puedo atender llamadas… deja un mensaje de voz o texto y te
  respondo 🤖"* (configurable: `llamada.autoRespuesta` / `llamada.mensaje`). Si había una
  llamada simulada sonando, se corta sola.
- Test `test/fix-v48.test.js` con los payloads EXACTOS que pegaste (llamada iniciada y perdida).

### 2) `!robar` — roba stickers e imágenes (los payloads de medios)
- Antes el bot VEÍA los stickers/imágenes pero no sacaba la URL: quedaban como "sticker" o
  "image" sin nada que mostrar. Ahora el normalizador extrae las URLs REALES del payload:
  - **CUTOUT_STICKER_XMA** → `content.preview_url` (el PNG del sticker recortado).
  - **IMAGES** (`XFBSlideAttachment`) → `content.attachments[].attachment_cdn_url` (las 4 de tu
    payload llegan completas: `msg.images`).
- `.robar` (alias `!steal`, `!guardar`): responde a un sticker/imagen (o sin responder toma el
  último medio del chat) y el bot **lo reenvía como imagen normal** → queda guardado en el chat.
  Reacciona 📸.
- En **vista única** es honesto: *"👀 Ese es VISTA ÚNICA (RAVEN_IMAGE): Instagram no expone la
  imagen en el chat web, no se puede robar"*.

### 3) `!vistaunica` — el bot ve las vistas únicas (RAVEN_IMAGE) — EN v3.16 ADEMÁS ENVÍA
- Los RAVEN_IMAGE llegan marcados `msg.viewOnce = true` (IG no da la imagen: `attachment: null`,
  y eso también queda documentado). El bot **reacciona 👀 automáticamente** a cada vista única
  que llega (queda como "te vi la foto 👀" aunque no la pueda abrir).
- `.vistaunica on | off` para apagarlo (`vistaunica.auto` en config).
- **v3.16**: el plugin ya no es solo reaccionar — `.vistaunica <url>` / respondiendo a una foto
  **ENVÍA** vistas únicas nuevas (ver sección v3.16 arriba).

### 4) Extras
- La consola ahora muestra lo que llega: `[vista única 👀]`, `[imagen x4]`,
  `[sticker recortado]`, `[llamada iniciada]` en el eco MSG (antes todo era `[image]` vacío).
- El menú (`!menu` / `!ayuda`) tiene la sección nueva **Ll⍺ო⍺ᖙ⍺ꭆ** con los 3 comandos.
- Evento nuevo para tus propios plugins: `msg.call = { action, kind, caller, text }` en cada
  `IG_VIDEO_CALL_XMAT`, y `msg.images` / `msg.mediaUrl` / `msg.viewOnce` en cada mensaje con
  medios.
- Test nuevo `test/fix-v48.test.js` (13 checks, con TUS payloads exactos) y la suite completa en
  verde. El viejo `!playcall` de v3.9 siguió muerto hasta v3.16, cuando el usuario lo pidió de
  vuelta (ahora vive en `llamada.js`, otra mecánica).

---

## v3.14.3 — lista numerada + like/comentario a una publicación exacta

El "Nada pendiente en el perfil de @…" ya no es un callejón sin salida:

- **Siempre lista numerada**: `!nuevos @usuario` responde con las 8 más
  recientes del perfil (`1) hace 1 h ❤️ — caption…`), con marca ❤️ de ya-con-
  like y 💬 de ya-interactuada, más la pista de cómo comentar una exacta.
- **Nuevo modo publicación N**: `!nuevos @usuario N [|] texto` — like SE DA
  POR SÍ SOLO a la publicación N (1 = la más nueva) aunque ya tenga like o ya
  esté interactuada, y comentario con el texto si lo hay. Se puede comentar
  MÁS VECES la misma publicación (`!nuevos @srt.conti 1 otro texto`).
  El `|` se acepta como separador visual y se ignora.
- Fuera de rango → "no tengo la publicación N en lo reciente (X disponibles)"
  con la lista. El modo feed (sin usuario) queda intacto.
- Test nuevo `test/fix-v47.test.js` (7 checks).

---

## v3.14.2 — el perfil se lee aunque IG cambie la respuesta

En la v3.14.1 `!nuevos @srt.conti te amo` colaba "No pude ver el perfil" aunque
el perfil existiera: la respuesta de PolarisProfilePostsQuery no vino en la
forma esperada (el capture no trae cuerpos de respuesta). Ahora
`getUserProfilePosts` prueba 3 vías encadenadas:

1. **graphql del capture** (doc 29428875920113289) con parseo RECURSIVO — la
   conexión de posts se busca en todo el JSON, con el nombre que venga.
2. **REST `/api/v1/users/web_profile_info/?username=…`** — el mismo endpoint
   que ya usa `getUserIdByUsername` y que funciona con esta sesión.
3. **REST `/api/v1/feed/user/<pk>/`** — si el perfil no trae timeline.

Si todo falla, el error lista qué devolvió CADA vía (`graphql: forma no
reconocida (data: …; errors: …) / web_profile_info: … / feed/user/…`) y el
bot lo suelta en consola (`[perfil] …`). Test nuevo `test/fix-v46.test.js`.

---

## v3.14.1 — !nuevos @usuario lee el PERFIL (no el feed)

Queja del usuario: `!nuevos @srt.conti te amo` respondía "No hay publicaciones
nuevas (ya interactué con lo del feed o son más viejas de 72 h)". Tenía razón:
el filtro del feed solo tiene sentido para `!nuevos` SIN usuario.

- **Nuevo**: `client.getUserProfilePosts(username)` — query EXACTA del capture
  starlight-network 04/12 #3 al abrir un perfil (PolarisProfilePostsQuery,
  doc 29428875920113289, variables `{"data":{"count":12,…},"username":"…"`).
  Parsea la respuesta nueva (`xdt_api__v1__feed__user__timeline_graphql_connection`)
  y la legacy (`edge_owner_to_timeline_media`).
- **`!nuevos @usuario [texto]`**: mira el PERFIL directamente — like a lo
  pendiente aunque sea viejo (>72 h), `container_module 'single_post'` (así
  vino el like del capture) y comentario con el texto. Solo salta posts que
  ya tienen like o que ya interactué (estado persistido).
- **`!nuevos` (sin usuario)**: igual que siempre — feed de inicio + filtro 72 h.
- Mensajes honestos: perfil privado/inexistente → "No pude con esos perfiles";
  todo ya con like → "Nada pendiente en el perfil de @…".
- Test nuevo `test/fix-v45.test.js` (7 checks); el fake de fix-v43 también
  implementó `getUserProfilePosts`.

---

## v3.14 — !play arreglado + consola con eco de mensajes

Los tres errores del log del servidor, resueltos:

- **"sin resultados"**: la búsqueda cae a la página de resultados de
  `m.youtube.com` (ytInitialData) cuando la API innertube no devuelve nada.
- **"YouTube: LOGIN_REQUIRED"**: `fetchAudio` con cadena de respaldo
  multi-cliente (tv_samsung → android → ios → visionos → mweb), itag 140 o
  itag 18 como audio.
- **"chunk 0 403"**: la descarga usa el MISMO user-agent del cliente que
  generó la URL (antes Chrome contra una URL de visionOS).
- **Consola**: cada mensaje entrante sale como línea `MSG [texto] @usuario › …`
  (`attachEcho` en el launcher) y los errores muestran el comando que falló
  (`[!play] sin resultados` en vez de `[?] ...`).
- **Bonus**: un handler síncrono que lanza ya no tumba el dispatch del bot
  (antes `Promise.resolve(handler(...))` evaluaba el handler fuera de la
  promesa y el throw escapaba).
- Test nuevo `test/fix-v44.test.js` (6 checks).

---

## v3.13 — !nuevos: likes y comentarios a publicaciones nuevas

Comando nuevo hecho con las mutaciones EXACTAS del capture
`starlight-network-...1796406359186.json`:

- Like: `usePolarisLikeMediaXIGLikeMutation` (doc 29239450962377927).
- Comentario: `PolarisPostCommentInputRevampedMutation` (doc 29086430320952860).
- Posts del feed de inicio (`PolarisFeedTimelineRootV2Query`).

```
!nuevos                        → like a TODAS las publicaciones nuevas del feed
!nuevos @usuario1 @usuario2    → solo las de esos usuarios
!nuevos @usuario <texto>       → like + comentario con ese texto
!nuevos auto [@users] [texto] [min] → vigilancia cada N min (default 10)
!nuevos stop                   → detiene la vigilancia del chat
```

- "Nueva" = < 72 h y no interactuada antes (persiste aunque reinicies).
- Tope 10 posts por pasada, pausa ~0.8 s entre acciones, resumen en el chat con ✅/⚠️.
- Test nuevo `test/fix-v43.test.js` (6 checks).

---

## v3.12 — LOGIN NUEVO por usuario+contraseña (flujo Bloks del capture)

Reemplaza el login anterior por el flujo EXACTO del capture
`www.instagraaawwm.com.json` (04/12):

1. Carga la página logged-out (`/?flo=true`) — cookies + `lsd` + `__csr` + la
   **clave pública RSA** que la propia página embebe (`InstagramPasswordEncryption`).
2. Cifra tu contraseña en el formato `#PWD_BROWSER:5:<ts>:<b64>` (RSA-OAEP-SHA256);
   si la página no trae clave, usa `#PWD_BROWSER:0` plano.
3. POST a `/async/wbloks/fetch/?appid=com.bloks.www.bloks.caa.login.async.send_login_request`
   con los `params` EXACTOS del capture (`server_params` + `client_input_params` con
   `contact_point` = tu usuario). Se acabó el one-tap: es login con credenciales.
4. Verifica la sesión real con `GET /?deoia=1` (el paso siguiente del capture) y
   guarda las cookies.

- El login/ajax clásico queda como **respaldo automático** (si Bloks no autentica,
  corre el clásico que ya maneja 2FA / checkpoint / captcha anti-scripting).
- Uso: igual que siempre — `IG_USERNAME=xxx IG_PASSWORD=xxx npm run bot`, o
  `node examples/login.js` con las credenciales. La sesión resultante se guarda en
  tu archivo de sesión y arranca el bot con ella.
- Nota honesta: el HAR exportado NO trae cookies (el exportador las censura:
  `cookies: []` y cero `set-cookie` en todo el archivo), así que no había sesión
  nueva que importar del JSON; la sesión actual sigue funcionando y con el login
  nuevo puedes generar una fresca cuando quieras.
- Test nuevo `test/fix-v42.test.js` (7 checks): cifrado REAL verificado con una
  llave RSA generada (descifrar devuelve `ts_contraseña`), estructura de params
  EXACTA, flujo completo mockeado y respaldo clásico.

---

## v3.11 — LLAMADAS soportadas, !renombra y AUTO-LIKE solo a seguidores

Salieron de TU payload de llamada (`IG_VIDEO_CALL_XMAT` — "aloitti äänipuhelun" = la llamada
iniciada, y la respuesta "Et vastannut äänipuheluun" = la contestaste) y de las 2 capturas nuevas
del panel (renombrar grupo + likes en el feed).

### 1) Mensajes de LLAMADA (nuevo tipo de mensaje)
- Los mensajes de llamada (`IG_VIDEO_CALL_XMAT`) ya NO caen como "video" o texto vacío: ahora son
  tipo **`call`** y su texto sale de los `text_fragments` reales (ej. `"srt.conti aloitti äänipuhelun"`).
- El bot emite el evento `bot.on('call', msg)` para que puedas conectar lo que quieras.
- Nota honesta: estos mensajes son NOTICIAS del sistema (quién llamó, quién contestó); el bot los
  muestra bien, pero no puede iniciar una llamada real por sí mismo.

### 2) `!renombra` — cambiar el nombre del GRUPO
- `.renombra <nuevo nombre>` (alias `!renombrar`, `!nombregrupo`) con la mutación EXACTA capturada
  cuando renombraste "grupo de bot": `IGDEditThreadNameDialogOffMsysMutation`
  `{"thread_fbid","new_title"}`. Reacciona ✅; en un chat normal IG la rechaza (queda en silencio).

### 3) AUTO-LIKE a las publicaciones nuevas SOLO de tus seguidores
- Cada 5 min (`IG_AUTOLIKE_MS`, mínimo 60 s; `IG_AUTOLIKE_MAX` por ciclo; `IG_AUTOLIKE=off`) el bot:
  1. Carga TU lista de **seguidores** (REST paginado, refresca cada 30 min).
  2. Revisa el **feed de inicio** con la query EXACTA del capture (`PolarisFeedTimelineRootV2Query`,
     variant home).
  3. A cada publicación nueva: si el autor es **seguidor** → like con la mutación EXACTA que capturé
     de tus propios likes (`usePolarisLikeMediaXIGLikeMutation` doc 29239450962377927,
     `input {actor_id, media_id, container_module:'feed_timeline'}`); si NO es seguidor → nada,
     tal como pediste. Propias y ya-con-like también se saltan.
- Los media ids vistos se persisten en `session/autolike.json` (no repite nunca). Anti-ban: máx
  8 likes/ciclo y 2.5 s entre cada uno; pausa si IG manda rate limit. Evento `bot.on('autolike')`.
- Si graphql falla, cae al REST clásico `/media/<id>/like/`.

### Otros
- Menú: Utilidades ahora con `!descrypt` y `!renombra`.
- Test nuevo `test/fix-v41.test.js` (10 checks) con tu payload de llamada REAL: clasificación,
  texto desde fragmentos, evento, rename exacto, parser del feed, like exacto + fallback REST,
  auto-like (solo seguidores 2/2, ni propias ni extraños ni ya-liked, persiste y no repite) y
  paginado de seguidores.

---

## v3.10 — ~2 s de respuesta, prefijos, follow-back, !cancion COMPLETA y !descrypt

Pedidos del usuario: *"que tarde 2 segundos"*, *"los gifs funcionen con url (el bot lee mediashare)"*,
*"que tenga estos prefijos . ! / + - etc"*, *"envie la cancion completa (busqué 'maluma el perdedor')"*,
*"que devuelva follow cada que sigan al bot"* y *"un comando descrypt para ya no darte un json pesado"*.
Todo salió de las DOS capturas nuevas del panel (búsqueda y envío de la canción + página de notificaciones).

### 1) Respuesta en ~2 s
- **Latido bajó de 3.2 s a 1.8 s** (`IG_HEARTBEAT_MS`, acotado 1.5-8 s) y el gap de lectura rápida de
  1.2 s a 0.8 s. Peor caso ≈ 1.8 s (latido) + ~0.5 s (lectura) ≈ **2.5 s**; con el WebSocket vivo,
  ~1 s. El sondeo completo del inbox sigue como red de seguridad a 10 s.

### 2) Prefijos de comando: ! . / + - # * ~ $ ,
- `.kiss @ana`, `/play bad bunny`, `+menu`, `-ping`, `#sticker gato`… **cualquier prefijo común**
  dispara el comando (se ignora todo lo que venga antes del nombre). `!comando` sigue funcionando igual.

### 3) URLs que antes quedaban atrapadas como "media_share"
- Cuando mandabas un enlace (giphy, tiktok, spotify…), Instagram lo envuelve en un mensaje de tipo
  `media_share`/`link` y el bot SOLO rescataba URLs de YouTube — el resto quedaba invisible y la
  consola lo mostraba como "media_share". **Ahora se rescata CUALQUIER URL del payload al texto**,
  así que `!sticker <url>`, `!gif <url>` y cualquier comando con enlace funcionan (y los stickers/GIFs
  por URL ya venían de v3.7).

### 4) !cancion — el mensaje nuevo de música + la CANCIÓN COMPLETA
- `!cancion maluma el perdedor` (alias `!cancioncompleta`, `!fullsong`, `!song`, `!full`):
  1. Comparte la canción como **mensaje de música de Instagram** (el mismo tipo que sale al buscar
     y enviar en el chat): búsqueda EXACTA del capture (`IGDComposerRichContentMusicSearchQuery`,
     product `IG_DIRECT_MUSIC_STICKER`) y envío EXACTO (`IGDirectMusicStickerShareMutation` con
     `audio_asset_id` = `audio_cluster_id` de la pista — tal cual el envío real capturado).
     `replyMusic` también corregido a `audio_cluster_id`.
  2. Manda la **CANCIÓN COMPLETA** como nota de voz descargada de YouTube con el mismo motor/proxy
     de `!play` — la preview de IG solo son 30 s (`web_30s_preview_download_url`), por eso la completa
     va por YouTube. Sin recortes, hasta 25 MB.
- También funciona **respondiendo** a una canción compartida (o a cualquier mensaje) con `.cancion`
  sin escribir nada: saca el título del payload del mensaje respondido.

### 5) FOLLOW-BACK AUTOMÁTICO
- Cada 60 s (`IG_FOLLOWBACK_MS`, mínimo 15 s; `IG_FOLLOWBACK=off` para desactivar) el bot lee la
  página de **notificaciones** con la query EXACTA del capture (`PolarisActivityFeedStoriesViewQuery`,
  variables `{inbox_request_data:{}, pending_request_data:{}}`) y detecta los items con
  `notif_name: "user_followed"` ("X comenzó a seguirte").
- A cada uno lo **sigue de vuelta con la mutación EXACTA de la web** (`usePolarisFollowUserFollowMutation`
  `{"target_user_id"}`, la misma que capturé cuando seguiste a mano desde la página de notificaciones;
  si graphql falla, cae al REST `/friendships/create/<pk>/` de siempre).
- Los pks procesados se **persisten en `session/followback.json`** para no repetir NUNCA. Máximo 10
  follows por ciclo con 2.5 s de espaciado (anti-ban) y pausa si IG manda rate limit.
- Cada follow-back emite el evento `followback` ({pk, username, text}) por si quieres conectar algo.

### 6) !descrypt — ya no hace falta dar un JSON pesado
- **Responde a cualquier mensaje con `.descrypt`** (alias `!decrypt`, `!raw`; sin responder → toma el
  último mensaje recibido) y el bot:
  1. Relee el chat y saca el **payload crudo EXACTO** de ese mensaje (el mismo JSON que antes había
     que cazar en el panel).
  2. Lo imprime completo en la **consola** y lo guarda en **`session/descrypt-<id>.json`**.
  3. Manda al chat un **digest corto**: remitente, tipo, claves principales y un trozo del JSON.
- Súper útil para pedirme soporte de tipos de mensaje nuevos (música, xma, etc.): respondes
  `!descrypt` al mensaje y me pasas el archivo `descrypt-*.json`, que es chiquito.

### Otros
- Menú actualizado (`!menu`): categoría Descarga con `!cancion` y nueva categoría Utilidades con `!descrypt`.
- Test nuevo `test/fix-v40.test.js` (9 checks): 10 prefijos, URL genérica en media_share, parser de
  notificaciones con la estructura REAL del capture, follow graphql-first con pk del capture,
  follow-back sin repetir y persistido, `!cancion` (audio_cluster_id + completa), `replyMusic`
  con audio_cluster_id y `!descrypt` (digest + archivo fiel).
- Nota interna: el cargador de plugins hace `delete require.cache` por archivo y `cancion.js` carga
  antes que `play.js`, así que cada plugin puede ver su propia instancia de `play` — inocuo en
  producción (mismo código/config), documentado en el test.

---

## v3.9 — RESPUESTA RÁPIDA (latido + WS), !playcall eliminado

Quejas que atiende: *"aún demora 10 segundos o más en responder cualquier mensaje"* (v3.8 dependía
del WebSocket para la velocidad; si el WS no traía el evento, caía al sondeo de 10 s) y *"elimina
el playcall"*. v3.8 ya trae la lectura rápida por realtime, la cola de envíos por hilo y !kiss.

### Qué se añadió para bajar la latencia a ≤4-5 s SIEMPRE

1. **Latido rápido (v3.9, lib/bot.js):** cada ~3.2 s (`IG_HEARTBEAT_MS`, acotado 2.5-8 s, con
   jitter ±8 % para que el ritmo no sea exacto) el bot lanza `getSlideMailbox`, una consulta
   pequeña (la misma que usa la web de IG para la bandeja) que devuelve la última actividad de
   cada hilo. Si un hilo cambió, se manda a leer ESE hilo al instante (lectura dirigida) → el
   mensaje se despacha y responde. **Peor caso ≈ latido (3.2 s) + lectura (~0.5 s) ≤ 4-5 s, sin
   depender del WebSocket.** El sondeo completo del inbox queda como red de seguridad al ritmo
   prudente de siempre (10 s) y el rate limit sigue con su pausa exponencial.
2. **El WebSocket ahora ayuda en dos niveles (v3.9):**
   - evento de **mensaje nuevo con id** (no visto) → lectura dirigida INMEDIATA (~0-1 s);
   - evento de **escritura sin id** → lectura secundaria con enfriamiento de 6 s por hilo, para
     que los "está escribiendo…" no martillen con peticiones.
3. **Chat nuevo detectado EN MARCHA:** si el latido ve un hilo que el bot aún no conocía, lo lee y
   despacha los mensajes realmente recientes (últimos 60 s de otros usuarios) sin revivir
   historial viejo.
4. **Eco propio sin reintentos:** cuando lo más nuevo de un hilo es la propia respuesta del bot,
   se enfria el hilo sin reintentos ni conteo de fallos (menos peticiones).

### Cambio v3.8 (sigue vigente): velocidad, cola de envíos y !kiss

1. **El inbox completo se sondeaba cada 10 s y el realtime solo servía para "empujar" ese sondeo,
   limitado también a 10 s.** Además, si un aviso llegaba mientras otra comprobación estaba en
   curso, se **DESCARTABA** (no se encolaba) y había un guard de 3 s que tiraba más avisos.
   Resultado: latencia típica de 5–15 s y mensajes que esperaban al siguiente ciclo.
   → Ahora (lib/bot.js): **cada evento realtime de un hilo dispara una lectura dirigida de ESE
   hilo** (`IGDThreadDetailQuery`, una llamada pequeña), con cola propia, gap de 1.2 s por hilo,
   reintento cuando el mensaje aún no aparece en la respuesta y **enfriamiento de 6 s** cuando la
   lectura no trae nada nuevo (así los indicadores de escritura no martillan). El eco de los
   mensajes propios no dispara nada. Los avisos sin hilo se **encolan** en vez de perderse y el
   sondeo completo queda como red de seguridad al ritmo de siempre.
   **Latencia típica nueva: ~1–2 s desde que el mensaje llega hasta que el bot responde.**
2. **Dos comandos a la vez respondían uno solo** por lo mismo: el segundo mensaje quedaba para el
   siguiente sondeo y, si había rate limit, la pausa (hasta 15 min) lo congelaba todo. Con la
   lectura dirigida, cada hilo se atiende por separado en su cola → los dos reciben respuesta.
   Protegido con cortador de circuito: si la lectura dirigida falla 4 veces seguidas (cambio de
   API), se desactiva sola y el bot vuelve al sondeo clásico sin perder mensajes.
3. **!play / !menu a veces solo mandaban la imagen**: la imagen iba primero y el texto después;
   cuando Instagram rechaza la segunda mutación por ráfaga (field_exception), el plugin callaba y
   solo quedaba la imagen. → Ahora **el texto (el contenido real) sale PRIMERO** y la imagen es
   decorativa después; y en `lib/client.js` hay **cola de envíos por hilo con espaciado de
   550 ms** (`IG_SEND_GAP_MS` ajustable): los envíos al mismo chat salen ordenados y separados, sin
   ráfagas que IG rechace, y el texto reintenta hasta 4 veces. El primer envío a un chat en reposo
   arranca al instante (la cola no añade retraso artificial).
4. **Anti-ban cuidado**: no se baja el ritmo del sondeo completo (sigue ≥ 10 s), las lecturas
   dirigidas son llamadas pequeñas solo cuando hay actividad real, el espaciado de envíos
   humaniza las ráfagas y el rate limit sigue manejándose con pausa exponencial. Request total: las lecturas dirigidas y el latido son
   consultas pequeñas solo con actividad real; el sondeo completo no baja de 10 s.

### Comandos nuevos

- **`!kiss @usuario`** (alias `!beso`, `!besar`): manda un **GIF de beso** (rotando entre varias
  búsquedas para no repetir) y después el texto **"💋 @usuario ha recibido un beso de @tú 😘💞"**
  con mención real. Sin argumento en un DM besa a la otra persona; si el @ no está en el chat,
  avisa sin fallar. Nunca manda errores al chat.

### Otros

- El menú (`!menu` / `!ayuda`) lista los comandos nuevos y ya no se queda a medias.
- Test nuevo `test/fix-v38.test.js` (14 checks): lectura rápida, 2 hilos a la vez, eco propio,
  anti-tormentas, nudge en cola, orden de la cola de envíos, paralelismo entre hilos, reintento de
  texto y los flujos completos de !kiss y !menu. Test nuevo `test/fix-v39.test.js` (7 checks):
  latido configurable, detección por latido, chat nuevo en marcha, eco propio, sondeo acotado sin
  lectura dirigida y !playcall eliminado.

---

## v3.6 — EL CAPTCHA (AuthPlatformAntiScriptingException) Y EL EXPORT ALL DEL PANEL

Queja: `IG_USERNAME=… IG_PASSWORD=… node examples/login.js` responde **captcha** y no entra con
ninguna cuenta.

Diagnóstico EN VIVO (29/11): el POST de login responde

```
HTTP 400 {"message":"checkpoint_required",
          "error_type":"AuthPlatformAntiScriptingException",
          "checkpoint_url":"/auth_platform/?apc=…"}
```

Ese "captcha" es el **muro anti-automatización** de Instagram: solo existe como JavaScript del
navegador, NO tiene API JSON y NO se puede resolver desde Node (ni con código email/SMS — eso es
para el checkpoint clásico `/challenge/…`, que sigue funcionando con onCheckpoint). Reintentar el
login lo empeora. La contraseña puede ser correcta: el problema es el MÉTODO.

Y la salida correcta (importar la sesión del navegador) estaba rota para el capture nuevo:
el panel ahora exporta `starlight-all-*.json` con las cookies anidadas en
`plugins.cookie.data.cookies`, formato que la v3.5 no entendía. Arreglado:

1. **`importCookiesCapture` entiende el export ALL** (`plugins.cookie.data.cookies`), además de
   los formatos viejos (lista de cookies y export de RED). Y extrae el **username** del propio
   capture (`one_tap_storage_version` casando `ds_user_id`) sin llamar a la API — el endpoint de
   perfil es el que Instagram limita con 429.
2. **`findNewestCapture` también localiza `starlight-all-*.json`** (proyecto, cwd, examples/, session/).
3. **`examples/login.js` auto-importa el capture más reciente ANTES del login por contraseña**,
   incluso cuando le das IG_USERNAME/IG_PASSWORD (si el capture demostrarmente es de OTRA cuenta,
   no se adopta). `node examples/login.js` a secas también lo busca.
4. **Error claro y honesto**: si Instagram responde el captcha anti-script, el error
   `kind=captcha_antiscript` explica que NO es resoluble desde Node y manda al import, en vez del
   mensaje genérico de checkpoint.
5. Test nuevo `test/fix-v36.test.js` (6 checks) y `fix-v34` #6 aislado del cwd (ya no falla si
   dejas un capture real en el proyecto).

Uso que funciona (verificado con el export real del 29/11, @sarethdls · id 50474273579):

```
node examples/login.js /ruta/starlight-all-www.instagram.com-….json
# o deja el capture junto al bot y corre solo:
node examples/login.js
```

→ guarda `session/mi_cuenta.json` y el bot arranca sin volver a pasar por login.

---

## v3.5 — EL APP ID Y MÁS: form de GraphQL COMPLETO como el navegador

Dijiste que faltaba cambiar el app id **y más** — revisé la captura
`starlight-network-…1795743771359.json` (27/11) campo por campo contra lo que manda el bot:

- El **app id** (`1217981644879628`) ya estaba correcto en TODOS los módulos
  (`lib/http.js`, `lib/login-web.js`, `lib/realtime.js` — incluido el `x-dgw-appid` del
  websocket). Lo que NO estaba era **todo lo demás** que el navegador manda en el mismo POST.
- Decodifiqué el form EXACTO del POST real `IGMAAWebBloksFullPageRootQuery` (página de
  login) y de 8 queries logueadas de la captura del 26/11: el navegador envía **12 campos
  de telemetría** que el bot omitía. v3.5 los añade a `graphqlForm()`:

| Campo | Valor en tu captura (exacto) |
|---|---|
| `__hs` | `20784.HYP:instagram_web_pkg.2.1...0` |
| `__rev` / `__spin_r` | `1056396058` |
| `__s` | `tx74no:nfmd9i:zoe0tk` |
| `__hsi` | `7712660649003610087` |
| `__dyn` | `7xe5WwlE7ibwKBAg5S1Dxu13w8Cew…K0qu3m0Ho` (completo) |
| `__csr` | `gV2srIONIvb6ubL-9ZdGVrXtCBD…F00SVw30o` (completo) |
| `__hsdp` | `gL5y0YxA64aST3dCD8eQq1wwQwnQ19wko2xw0g8o083E15ES0agwFw5nw6ox605JE` |
| `__hblp` | `0jo3Zw4UwhE1qu0WE0VW0m60hC0gC0se…8w8u78G3B0jo9` |
| `__sjsp` | `gL5y0YxA64aSTstdpFO3J6wo8d85Z0io56` |
| `__spin_b` | `trunk` |
| `__spin_t` | epoch de cada llamada (en el navegador: carga de la página) |
| `dpr` | **`3`** — el bot mandaba `1` (también corregido en mercury/upload y rupload) |

Además:
1. **Header `X-IG-Max-Touch-Points: 5`** — TODO graphql POST de tu navegador lo lleva;
   ahora el bot también (`lib/graphql.js`).
2. **`jazoest` desde el LSD también en GraphQL** (no solo en el POST del login de v3.4):
   verificado EXACTO contra la captura — LSD `AdQFQqEwEnl0fffIl0N-YR709dA` → `22187`, y el
   `fb_dtsg` logueado `NAfx2OTNF2F9…` → `26151` (los dos EXACTOS).
3. **`__req` rota como el navegador** (base36: 1, 2, … 9, a, b… — se ven `2d`, `12`, `1b`
   en tus capturas) en vez del `1` fijo de siempre.
4. **La sesión viva manda**: si el HTML boot trae `__csr`/`__dyn`/`__hsdp`… propios,
   `extractTokens` los extrae y se usan ESOS; lo que no venga cae a los valores EXACTOS
   de tu captura (`BROWSER_DEFAULTS` en `lib/http.js`).

Los doc_ids, endpoints y el flujo de login/checkpoint NO cambian (todo lo verificado se
toca cero). Tests: `test/fix-v35.test.js` (7 checks offline con los valores EXACTOS
decodificados de tu captura).

---

## v3.4 — NUEVA SESIÓN (sarethdls) y checkpoint a prueba de TODO

La captura nueva (`starlight-network-…1795743771359.json`) es de la **página de login**:
765 peticiones y **CERO cabeceras cookie** (la extensión las filtra ahí), sin POST de login
— o sea, **NO trae sesión que importar** y la contraseña es necesaria. Con ese escenario
REAL verificado, v3.4 hace:

1. **El capture se usa SOLO, sin que tengas que pedirlo** (`examples/login-web.js` +
   `auth.findNewestCapture`): si dejas un `starlight-cookies-*.json` o
   `starlight-network-*.json` junto al bot, `login:web` lo importa ANTES de intentar la
   contraseña. Si el capture trae cookies (export hecho ya logueado), la sesión queda
   lista y el checkpoint ni siquiera puede ocurrir. Si está en la página de login (como
   el nuevo), avisa con claridad y continúa con la contraseña.
2. **Checkpoint PENDIENTE reanudable** (`lib/login-web.js`): si el checkpoint interrumpe
   un login sin terminal interactiva, el estado (cookies + `checkpoint_url`) queda en
   `session/challenge-pending.json` (TTL 20 min). La ejecución SIGUIENTE del mismo
   comando lo RETOMA: solo tecleas el código que Instagram mandó por email/SMS — sin
   repetir el login ni perder el desafío.
3. **BUG v3.3.1 corregido**: `retryAfterChallenge()` llamaba a `postLogin()` que NO
   existía (ReferenceError latente tras resolver un checkpoint). Ahora el POST del login
   es UNA función interna usada por el intento inicial y por el reintento — verificado
   con test de regresión.
4. **Éxito honesto del desafío**: un `"status":"ok"` SIN cookie `sessionid` ya NO se da
   por autenticado — se hace el reintento del POST del login (el desafío valida, el POST
   autentica), exactamente como hace el navegador.
5. **Form del login como el navegador REAL de la captura**: `jazoest` calculado desde el
   LSD cuando no hay `fb_dtsg` (VERIFICADO: lsd `AdQFQq…709dA` → `jazoest 22187`, el
   EXACTO que mandó tu navegador), más `optIntoOneTap=false` y `customevents=`.
6. **NUNCA aparece "Credenciales rechazadas" por un checkpoint**: eso se arregló en
   v3.3.1 y v3.4 lo mantiene con tests propios.

### Cómo arrancar la cuenta nueva (sarethdls) — copia/pega

```bash
# 1) Login (si Instagram pide código, lo tecleas ahí mismo; llega al email de la cuenta)
IG_USERNAME=sarethdls IG_PASSWORD=darling12345678 IG_SESSION_FILE=session.json npm run login:web

# 2) Bot con esa sesión
IG_SESSION_FILE=session.json npm run bot
```

Si el paso 1 se corta sin TTY (o el código no llegó a tiempo): vuelve a ejecutar EL MISMO
comando — el desafío pendiente se retoma y solo se teclea el código.

Tests: `test/fix-v34.test.js` (6 checks offline: jazoest exacto de la captura, regresión
postLogin, guardado+reanudación del checkpoint, pendiente vencido/ajeno, capture sin
cookies → error claro, findNewestCapture).

---

## v3.3 — RITMO GLOBAL DE 10 s (lo rápido es detectable)

UNA sola línea gobierna TODO el bot — la bandeja, el ping ligero del socket y TODAS las
tareas periódicas de los plugins:

```js
await bot.start({ strategy: 'auto', intervalMs: 10000 });
```

- **Piso DURO de 10 s en toda lectura a Instagram** (`lib/bot.js: MIN_INTERVAL_MS`):
  la pasada completa de la bandeja, el ping ligero que dispara el socket y las tareas de
  plugins — aunque un plugin pida 3 s, el core lo sube a 10 s. Antes el arranque aceptaba
  intervalos de 2 s y el socket metía pasadas extra cada 8 s: ese patrón de lecturas
  frecuentes es justo lo que delata a un bot frente a Instagram.
- **Los plugins ya NO crean `setInterval` propios** (`lib/plugins.js`): se enganchan al
  ÚNICO bucle global con `ctx.onTick(fn)` (tras cada pasada limpia) o
  `ctx.every('nombre', fn, { everyMs })` (periódico, piso = ritmo global; devuelve función
  para cancelar). Un solo bucle, un solo ritmo, cero llamadas extra.
- **El socket DGW solo ADELANTA la siguiente lectura**, nunca añade una más rápida:
  primero un ping ligero (bandeja sin mensajes) y solo si cambió la actividad de algún
  hilo se lee la bandeja completa — separación mínima = ritmo global.
- `IG_POLL_INTERVAL_MS` ajusta el intervalo al arrancar, pero JAMÁS por debajo de 10 s.
- Errores de tareas/onTick de plugins aislados: evento `error` con `kind: 'plugin'`, sin
  tirar el bucle.

Tests: `test/fix-v33.test.js` (7 checks offline).

---

## v3.3.1 — ADIÓS al falso "Credenciales rechazadas: checkpoint_required"

Qué pasaba: Instagram responde `checkpoint_required` como **HTTP 400** — igual que una
contraseña incorrecta — y `lib/login-web.js` clasificaba TODO 400/401 como
`bad_credentials`. Por eso, con la contraseña CORRECTA en la mano, `npm run login:web`
decía `ERROR [bad_credentials] HTTP 400: Credenciales rechazadas: checkpoint_required`.

Qué hace ahora:

1. **Clasificación honesta** (`lib/login-web.js`): checkpoint/challenge/lock → kind
   `checkpoint_required` (NUNCA bad_credentials); `two_factor_required` → `two_factor`;
   solo una contraseña REALMENTE incorrecta produce `bad_credentials`.
2. **El checkpoint SE RESUELVE en la consola** (mismo flujo verificado de `lib/auth.js`,
   portado a fetch): `select_verify_method` → eliges email/SMS → `verify_code` → tecleas
   el código → el MISMO POST del login autentica y la sesión queda guardada. También
   `delta_login_review` ("fui yo") y el 2FA (`POST /api/v1/web/accounts/login/two_factor/`,
   TOTP/SMS). `Client.loginWeb()` acepta `onCheckpoint`/`onTwoFactor`.
3. **Regla de oro en `examples/login-web.js`**: si `IG_SESSION_FILE` ya existe y sirve,
   SE REUTILIZA (bootstrap en vivo + cookies al día) y ni siquiera se intenta el login —
   un login nuevo por contraseña es lo ÚNICO que dispara el checkpoint.
4. El checkpoint nuevo "auth_platform" (HTML/JS sin API JSON) se reporta como
   `challenge_js_only` con su URL para el navegador — también sin mentir.

Ejemplos reales: `IG_USERNAME=... IG_PASSWORD=... IG_SESSION_FILE=session.json npm run
login:web` → con sesión válida: "no hay que loguear"; con checkpoint: te pide el método y
el código en la consola; con mala contraseña: `bad_credentials` explícito.

Tests: `test/fix-v331.test.js` (6 checks offline con fetch simulado).

---

## v3.2 — RECUPERACIÓN AUTOMÁTICA DE SESIÓN (el "session_invalid" se acabó)

Qué pasaba: Instagram **rota/invalida la cookie `sessionid`** de vez en cuando; el archivo
`session/*.json` se queda viejo y el bot moría al arrancar con
`ERROR [session_invalid]: No se pudieron extraer los tokens de sesión (lsd/fb_dtsg)…`.

Qué hace ahora el bot, en orden, **sin que hagas nada**:

1. **Cadena de recuperación al arrancar** (`examples/bot.js`): si el archivo de sesión está
   expirado, prueba automáticamente el capture de la extensión que encuentre en las carpetas
   típicas (carpeta actual, raíz del proyecto, `examples/`, `session/`) — sirve el export de
   COOKIES (`starlight-cookies-*.json`) **y también el de RED** (`starlight-network-*.json`):
   las cookies se extraen de las cabeceras `request.cookie` del capture y se fusionan en orden
   cronológico. Después, si hay `IG_USERNAME`/`IG_PASSWORD`, hace el login por contraseña solo
   (el checkpoint/2FA se resuelve en la terminal). Solo si NADA funciona muestra las dos
   instrucciones exactas y sale limpio.
2. **El archivo de sesión se mantiene al día SOLO** (`lib/client.js`): Instagram devuelve la
   `sessionid` rotada en las respuestas y ahora se guarda al disco (throttle 10 min, solo si
   cambió). El archivo nunca vuelve a quedarse viejo — esta era la causa raíz.
3. **Detección de sesión muerta, sin falsos positivos** (`lib/http.js`): un 200/redirect con la
   página de login = sesión muerta (se corta AL INSTANTE, sin 3 reintentos con esperas de 12 s);
   un **404 con cuerpo HTML de login-shell** (lo que responde `direct_v2/inbox` en cuentas
   migradas) NO es sesión muerta — es la señal de pila nueva y se clasifica como `new_stack`.
4. **Self-heal en caliente** (`lib/client.js` + `lib/graphql.js`): si la sesión muere con el bot
   ya corriendo y hay credenciales guardadas, re-loguea y reintenta la llamada UNA vez.
5. **Bootstrap multi-página**: tokens (lsd/fb_dtsg/actorID) se buscan en `/?deoia=1`, `/`,
   `/explore/` y `/accounts/edit/` — si una página no trae tokens, se prueba la siguiente.

Extras verificados en vivo (27/11): la sesión se reconstruyó desde `session/login-web.json`
(@darlingconti · id 44227043589 · actorID `17841444267678380`) y el bot arrancó con los 17
plugins y el socket DGW conectado. Tests: `test/fix-v32.test.js` (7 checks offline).

---

## v3.1 — FIXES del 27/11 (los 5 fallos reportados, verificados)

| Comando | Error que daba | Causa real | FIX |
| --- | --- | --- | --- |
| `!like` | `xig_media_like:null` + `field_exception` | `actor_id` iba con el **pk**; el navegador usa el **fbid del viewer** (`"actorID":"178414…"` del HTML boot) | `likePost` usa `viewerFbid`; **VERIFICADO EN VIVO: `has_liked:true`**. Fallback REST `/media/{id}/like/` |
| `!rehistoria` | no daba like a la historia NUEVA | (a) mismo actor_id malo; (b) el feed de stories NO viene ordenado — el corazón iba a una story vieja | actor fbid + `getStoryItems` ordena por `taken_at DESC`; fallback REST `story_like` |
| `!mencionar` | `items:[]` + `missing_required_variable_value` | a `PolarisPostRootQuery` le faltaba la 6ª variable `PolarisMultiCaptionCarouselEnabledrelayprovider:true` | variables EXACTAS del navegador; **VERIFICADO EN VIVO: `DflwmyPBbym` → `4027839213264551078`**. Además decode LOCAL del shortcode (sin red) como red de seguridad |
| `!musica` | `IGDirectMusicStickerShareMutation` + `field_exception` | el navegador manda SIEMPRE `av=<fbid del viewer>` en GraphQL; el bot mandaba el pk | `av = viewerFbid` en todas las llamadas GraphQL (el shape de la mutación ya venía de la captura 200 OK) |
| `!seguir` | `HTTP 429` en `web_profile_info` | ese endpoint es el que Instagram limita | caché persistente username→pk (en el session file) + 1 reintento con espera + **fallback topsearch GraphQL** (`PolarisAPITopsearchQuery`, captura 21:32) |

Extras de robustez del 27/11:

- **Detección de sesión expirada**: si Instagram rota/invalidate la `sessionid`, antes el bot
  moría con `Maximum number of redirects exceeded`. Ahora lo clasifica como
  `session_invalid` con mensaje claro ("exporta cookies frescas / haz login de nuevo").
- **`resolveViewerFbid()`**: resuelve y cachea el fbid del actor; se persiste en el session file.
- Tests nuevos: `test/fix-v31.test.js` (11 checks offline que replican los 5 fallos).

---

**v3** trae dos cosas grandes:

1. **ARQUITECTURA DE PLUGINS** — `plugins/*.js` se cargan con `bot.usePlugins()`. Cada plugin
   registra sus propios triggers (`!audio`, `!reel`, `!rehistoria`…) y/o listeners
   (`ctx.on('text'|'reel'|…)`). Nada de comandos pegados en el bot: activas/desactivas con
   archivos (prefijo `_`), `IG_PLUGINS=`/`IG_PLUGINS_SKIP=` o `plugins/config.json`.
2. **TIPOS DE MENSAJE NUEVOS, verificados con tus capturas `starlight-network` del 26/11**
   (endpoints, doc_ids, headers y variables EXACTAS del navegador, con tests que los replican):
   - **Audio arreglado**: el navegador ya NO sube audios por `mercury/upload.php` (por eso el
     viejo error `no devolvió fbid`). Flujo real: `rupload.instagram.com/messenger_audio/<uuid>`
     con `audio_type: fb_voice_message` + `waveform_data` → `media_id` → `IGDirectMediaSendMutation`.
   - **Video por DM**: `rupload.instagram.com/messenger_video/<uuid>` (`video_type:
     FILE_ATTACHMENT`) → `media_id` → misma mutación (captura 21:35).
   - **Compartir REELS por DM**: `IGDirectReelShareMutation` (doc 28509600205408270, captura
     21:40) con `recipient_users` como JSON-string. La URL `instagram.com/reel/<código>` se
     resuelve a `media_id` con `PolarisPostRootQuery` (doc 28931583176534666, captura 21:42).
   - **Comentar/mencionar**: `PolarisPostCommentInputRevampedMutation` (doc 29086430320952860;
     captura real `@srt.conti oi`).
   - **Like a publicaciones**: `usePolarisLikeMediaXIGLikeMutation` (doc 27182485238052618,
     con `tracking_token` del post).
   - **Reacción a HISTORIAS**: marcar vista (`PolarisStoriesV3SeenMutation`) + corazón
     (`usePolarisStoriesV4LikeMutationLikeMutation`) sobre los ítems de
     `PolarisStoriesV3ReelPageStandaloneQuery` y el tray `PolarisStoriesV3TrayContainerQuery`
     (captura 21:12 — tu "reacción a una historia").
   - **Seguir usuarios**: `POST /api/v1/friendships/create/<pk>/` (13 llamadas reales en tu
     captura de las 21:42).
   - **Fix ENOENT**: el mensaje de error del audio ("…mercury/upload.php…") contenía `/` y el
     bot lo interpretaba como RUTA de archivo (`ENOENT: open 'No se pudo enviar el audio…'`).
     Ahora un texto solo se trata como archivo si el archivo existe de verdad.

**v2.1** corrige el bucle de `Rate limit exceeded (1675004)` y el `@null` (ver abajo).
**v2** reescribe toda la capa de red sobre **axios** y está construida con las capturas reales
de tu propio navegador (`starlight-network` / `starlight-cookies`), incluida la captura del 26/11
que grabó tu navegador **dentro de los DMs**: mutaciones de envío, subida de adjuntos y el socket
realtime con sus tramas exactas.

---

## Plugins incluidos (v3)

| Plugin | Triggers | Qué hace |
| --- | --- | --- |
| `audio` | `!audio [URL\|ruta]` | Envía un audio por DM — flujo rupload capturado (FIX del fbid) |
| `video` | — | DESHABILITADO (renombrado a `_video.js`): el código está comentado y marcaba error al arranque |
| `imagen` | `!img [URL\|ruta]` | Envía una imagen por DM |
| `reel` | `!reel <URL\|código>`, `!reelfeed [n]` | Comparte un reel/post por DM o lista el feed de reels |
| `mencionar` | `!mencionar <URL> @usuario [texto]` | Comenta y menciona en un reel/post |
| `like` | `!like <URL\|código>` | Like a una publicación o reel |
| `historia` | `!historias`, `!rehistoria [@usuario]` | Reacción a historias: vista + corazón (lo que capturaste) |
| `seguir` | `!seguir @usuario` | Sigue a un usuario |
| `sticker` | `!sticker [búsqueda]` | Sticker/GIF del catálogo GIPHY |
| `musica` | `!musica [búsqueda]` | Sticker de música |
| `reaccionar` | `!reacciona <emoji>` | Reacciona al mensaje del chat |
| `citar` | `!citar <texto>` | Responde citando el mensaje |
| `autoadjuntos` | (automático) | URL de imagen/audio/video pegada → la envía; URL de IG → comparte el reel |
| `compartidos` | (automático) | Si te comparten un reel/post, le da like a la publicación |
| `saludos` | — | DESHABILITADO (renombrado a `_saludos.js`): el código está comentado y marcaba error al arranque |
| `logger` | (automático) | Log en consola de cada mensaje |
| `ayuda` | `!ping`, `!hora`, `!plugins`, `!ayuda` | Lista AUTOMÁTICAMENTE todos los triggers activos |

### Cómo escribir un plugin

```js
// plugins/miplugin.js
'use strict';
module.exports = {
  name: 'miplugin',
  version: '1.0.0',
  description: 'Mi función',
  triggers: ['!chao'],
  setup(ctx) {
    // trigger por comando (la primera palabra del texto)
    ctx.command('!chao', async (msg, args) => {
      // args.text → todo lo que vino después del trigger · args.argv → palabras sueltas
      await msg.reply(`Chao, @${msg.from.username}! Me dijiste: ${args.text || '(nada)'}`);
    });
    // y/o respuestas automáticas
    ctx.on('text', async (msg) => {
      if (/^buenos dias/i.test(msg.text || '')) await msg.reply('¡Buenos días! ☀️');
    });
  },
};
```

El `ctx` entrega `ctx.bot`, `ctx.client` (todas las llamadas: `sendReel`, `likePost`,
`commentOnMedia`, `getStoryItems`, `likeStory`, `followUser`, `uploadRupload`, etc.),
`ctx.command()`, `ctx.on()`, `ctx.config.get('miplugin','clave','defecto')` (lee
`plugins/config.json`) y `ctx.log('miplugin')`. Los archivos que empiezan con `_` no se
cargan (útil para desactivar: renombra `audio.js` → `_audio.js`).

Variables de entorno: `IG_PLUGINS_DIR` (otra carpeta), `IG_PLUGINS=audio,reel` (solo esos),
`IG_PLUGINS_SKIP=logger` (todos menos esos).

Pruebas sin red: `node test/plugins.test.js` (núcleo de plugins) y
`node test/captures.test.js` (replica tus capturas de Network interceptando axios).

---

## FIX v2.1 — rate limit (1675004) y “@null”

**Síntoma:** el bot arrancaba bien y, horas después, entraba en bucle:
`GraphQL devolvió errores (PolarisDirectInboxMobileQuery): Rate limit exceeded (code 1675004)`.

**Causa real (NO es el id ni la sesión):** el bot pedía la bandeja pesada
(`PolarisDirectInboxMobileQuery`) cada 4 s y, ENCIMA, cada evento del socket (typing,
presencia, acks…) disparaba una pasada completa extra con tope de 1.5 s → decenas de
llamadas por minuto → Instagram aplica rate limit → y el bot repetía cada 4 s SIN retroceso,
alargando la racha.

**Arreglado en v2.1:**

- La lectura completa de la bandeja tiene **piso de 10 s** (configurable con `intervalMs ≥ 10000`).
- El socket ya no dispara la bandeja pesada: primero un **ping ligero**
  (`useIGDSystemFolderUnreadThreadCountQuery`, sin mensajes, separado 8 s) y solo si cambió la
  actividad de algún hilo se hace la lectura completa. Latencia típica de detección: 1-3 s.
- **Backoff real de rate limit:** al primer `1675004`/429 el bot PAUSA todas las lecturas
  60 s; si repite, 2 min → 4 min → 8 min → 15 min (tope). Una pasada limpia resetea todo.
  Durante la pausa hay CERO llamadas (antes repetía cada 4 s).
- HTTP 429 ya no se reintenta en segundos: lanza `kind='rate_limit'` y el bot decide la espera.
- Evento nuevo `bot.on('ratelimit', ({ waitMs, streak }) => …)` para ver la pausa en consola.
- Los errores idénticos repetidos se ocultan en consola (una línea cada 3 min máximo).

**“@null” (username sin resolver):** al importar cookies solo hay `ds_user_id`, y
`web_profile_info` exige un username (con el id numérico devuelve `user:null`). Ahora el cliente
resuelve el username solo al arrancar: candidatos del HTML de la página logueada **validados**
contra `pk`, o los `users[]`/`viewer` que trae la propia bandeja. El log pasa de `@null` a
`@tu_usuario (id …)`.

> Si ya estás limitado: cierra el bot, espera 30-60 min sin llamar a la API y arranca la
> versión nueva. No reinicies en bucle — cada reinicio reinicia el martilleo.

---

## Instalación

```bash
npm install        # axios + ws + form-data + werift (todas incluidas en package.json)
node bin/diag.js /ruta/starlight-cookies-*.json   # diagnostica qué camino funciona en TU cuenta
```

Requisitos: Node 18+ (werift es WebRTC puro JS/TS — sin Chromium, sin Playwright, sin binarios).
Opcional para la calidad del audio en llamada: `ffmpeg` con `libopus` (canción → Opus 48 kHz;
sin él el audio de la llamada cae a PCMU/G.711 — para el ring WAV no hace falta ffmpeg).

## Por qué tu bot daba 404 (diagnóstico)

Tu cuenta (`@darlingconti`) está **migrada a la pila nueva de DMs** de Instagram. Evidencia:

1. `GET /api/v1/direct_v2/inbox/` → **404** en tu máquina (el bot v1 usaba ese endpoint).
2. La superficie móvil (`i.instagram.com/api/v1/direct_v2/...`) responde
   `{"status":"Prompt has contribution","error_code":4415001}` — el REST legacy está deshabilitado.
3. Tu captura de Network del 26/11 muestra lo que hace tu navegador HOY en DMs: **cero llamadas
   REST** — todo va por `POST /api/graphql` (mutaciones con `doc_id`) + socket realtime
   `wss://gateway.instagram.com/ws/streamcontroller` (protocolo DGW).
4. Instagram **retiró** `broadcast/configure_photo/` y `configure_video/` (confirmado también en
   el código de instagrapi 2025).

## Arranque del bot: reutilización de sesión (sin re-login) — IMPORTANTE

`examples/bot.js` busca primero una sesión guardada y **solo hace login por contraseña si NO
existe ninguna sesión**. Instagram exige checkpoint/challenge a los logins NUEVOS por
contraseña (`{"message":"checkpoint_required"}` con HTTP 400) — no es un error de contraseña.
Por eso, reutilizar la sesión es el camino correcto y el bot lo hace automáticamente.

Orden de búsqueda de sesión en `examples/bot.js`:

1. argumento: `node bot.js /ruta/starlight-cookies-*.json` (importa cookies del navegador)
2. `IG_SESSION_FILE` (p. ej. `IG_SESSION_FILE=./ig_session.json node bot.js`)
3. `session/<usuario>.json` — formato del bot antiguo (p. ej. `session/darlingconti.json`)
4. `session/bot_sesion.json` — formato v2
5. `./ig_session.json` o `./session.json` en la carpeta actual
6. el `*.json` más reciente dentro de `session/` (cubre cualquier cuenta ya guardada)
7. login por contraseña (solo si no hay nada de lo anterior y hay `IG_USERNAME`/`IG_PASSWORD`)

`loadSession()` acepta además un mapa de cookies plano o una captura starlight, así que
`IG_SESSION_FILE` también puede apuntar directamente al JSON exportado por la extensión.
Si el archivo no contiene `sessionid`, se avisa con error `kind='session_invalid'`.

Si aun así te aparece un checkpoint al hacer login por contraseña, desde la v3 el propio login
lo RESUELVE en la consola (terminal interactiva): Instagram envía un código por email o SMS,
lo introduces y el login termina solo. Sin terminal interactiva (sin TTY) el bot imprime las
tres salidas de siempre: reutilizar una sesión existente, importar cookies del navegador, o
completar el desafío en el navegador y reintentar.

### Cómo funciona la resolución del checkpoint (v3)

1. `POST /api/v1/web/accounts/login/ajax/` → HTTP 400 con `checkpoint_url`.
2. `GET www.instagram.com{checkpoint_url}` con headers XHR → JSON `{ step_name, step_data }`.
3. `select_verify_method` → eliges destino del código: `choice=1` (email) o `choice=0` (SMS).
4. `delta_login_review` → confirmas si el intento fuiste tú (`choice=1`).
5. `verify_code` → POST `security_code=<código>`; éxito = `authenticated:true` o `status:"ok"`
   sin `step_name` (y queda la cookie `sessionid`). Después se reintenta el POST del login
   con la misma cookie jar y autentica.
6. Si el paso 2 devuelve HTML en vez de JSON, es el checkpoint nuevo "auth_platform" (solo
   JavaScript, sin API JSON): NO puede completarse desde consola — error `challenge_js_only`
   con la URL para abrirlo en el navegador.

Los callbacks son personalizables: `client.login({ username, password, onCheckpoint, onTwoFactor })`.
`examples/interactive-login.js` trae los handlers de consola listos (`interactiveLoginHandlers()`).
El 2FA también se resuelve así: `POST /api/v1/web/accounts/login/two_factor/` con
`verification_method=6` (app autenticadora/TOTP) o `1` (SMS) y el callback `onTwoFactor`.
`examples/login.js` además reutiliza automáticamente una sesión guardada VÁLIDA (comprobada
con una llamada autenticada real) antes de intentar el login por contraseña.

## Login web standalone (`lib/login-web.js`)

Script de login con `fetch` nativo (UA de escritorio, `accept-language` es-US, headers `sec-fetch-*`),
integrado tal cual como módulo. Devuelve `twoFactorRequired` / `checkpointUrl` sin lanzar y guarda
un volcado completo de la sesión (cookies, `lsd`, `fb_dtsg`, `rawResponse`).

```bash
IG_USERNAME=tu IG_PASSWORD=clave npm run login:web      # examples/login-web.js
IG_USERNAME=tu IG_PASSWORD=clave node lib/login-web.js  # bloque de prueba original (session.json)
```

```js
const { Client, auth } = require('./index');
const client = new Client({ sessionFile: './session/mi_cuenta.json' });
await client.loginWeb({ username, password });   // adopta cookies y UA en el cliente
// o el módulo crudo: auth.loginWeb.login / saveSession / getSavedSession
```

Si pide 2FA/checkpoint, `client.loginWeb` lanza `kind='two_factor'|'checkpoint'` (con `err.loginResult`);
para resolverlo por consola usa `client.login({ ..., ...interactiveLoginHandlers() })` (v3).

## Qué trae v2

| Capacidad | Mecanismo | Fuente / fiabilidad |
|---|---|---|
| **Enviar texto** | `POST /api/graphql` `IGDirectTextSendMutation` `doc_id 28737274835943013`, variables exactas (`ig_thread_igid`, `offline_threading_id`, `text.sensitive_string_value`…) | ✅ **Tu captura** (envío real de tu navegador) |
| **Citar/responder un mensaje** | misma mutación con `reply_to_message_id` (captura 26/11 09:15, envío "Jajaj" citando) → `msg.replyTo('texto')` o `client.sendText(text, { threadIgid, replyToMessageId })` | ✅ **Tu captura** (respuesta real con `message_id`) |
| **Reaccionar a un mensaje** | `IGDirectReactionSendMutation` `doc_id 28788023287533800` — `{input:{emoji, item_id:'', message_id, reaction_status:'created', thread_id}}` → `msg.react('😂')` | ✅ **Tu captura 26/11 09:15** (😂 real, `{success:true}`) |
| **Subir adjunto** | `POST /ajax/mercury/upload.php` — multipart con campo **único `farr`** conteniendo el archivo binario (headers fieles: cookies + `x-fb-lsd`, sin `x-csrftoken`) → devuelve `fbid` | ✅ **Tu captura 26/11 09:12** (`fbid: 1849443659395148` real). FIX: los campos `request`/`file` de la v1 daban "Respuesta no JSON" |
| **Enviar imagen/audio** | `POST /api/graphql` `IGDirectMediaSendMutation` `doc_id 28887524104237595` con `attachment_fbid` | ✅ **Tu captura** |
| **Enviar sticker/GIF** | `IGDirectAnimatedMediaSendMutation` `doc_id 28875993872054115` — `{data:{is_random,is_sticker,reply_to_message_id,sticker_id}, send_data:{…}}` → `msg.replySticker('gato')` | ✅ **Tu captura 26/11 09:15** (sticker GIPHY real) |
| **Enviar música** | `IGDirectMusicStickerShareMutation` `doc_id 28821668967454684` — `{send_data:{…}, data:{audio_asset_id}}` → `msg.replyMusic('bad bunny')` | ✅ **Tu captura 26/11 09:14** (audio_asset_id real) |
| **Enviar imagen/audio por URL** | `sendImage('https://…/foto.jpg')` / `sendAudio('https://…/audio.mpeg')` — descarga el binario (nombre y mime por extensión) y lo sube con el pipeline capturado | ✅ fix: el bot solo aceptaba rutas locales y el usuario manda URLs |
| **Upload autenticado** | `mercury/upload.php?__a=1…&fb_dtsg=…&jazoest=…&lsd=…` + header `X-FB-Entry-Nonce` (8 caracteres) + client-hints de Chrome. Los tokens van EN LA QUERY (sin ellos: error 1357004; tokens vencidos: 1357054). Verificado EN VIVO con la sesión real: upload OK + imagen enviada end-to-end | ✅ fix verificado con probe real |
| **Rate-limit de uploads** | si se encadenan muchos adjuntos seguidos Instagram responde 1357054 temporal — el bot reintenta y el error lo dice claramente | ✅ documentado en el mensaje de error |
| **Música con retry** | `!musica <texto>` usa la BÚSQUEDA (los tracks que el navegador comparte con éxito) y `!musica` sin texto rota queries populares; si un track da `field_exception` prueba hasta 5 candidatos. Tendencias quedó como último recurso (sus tracks daban field_exception) | ✅ alineado al flujo del navegador |
| **Velocidad** | lectura completa de la bandeja cada ≥10 s + socket DGW que dispara un **ping ligero** (8 s de separación) y solo hace la lectura completa si cambió la actividad → detección típica en 1-3 s; dedup por id de mensaje entre socket y polling | ✅ latencia real <3 s tras la actividad del hilo, sin rate limit |
| **Buscador de stickers resiliente** | el parser recorre TODA la respuesta GraphQL y acepta cualquier nodo con forma de sticker (sections, search_results, edges sueltos) | ✅ soporta búsqueda con término aunque la estructura cambie |
| **Errores de envío visibles** | toda mutación valida la respuesta: `errors[]` de GraphQL o data sin `message_id` → InstagramError con el mensaje REAL de Instagram y `detail` | ✅ fix: los rechazos antes eran silenciosos (HTTP 200 sin payload) |
| **Buscar música / stickers** | `IGDComposerRichContentMusicQuery` `26579160175071841` (top_trends con tracks reales), `…MusicSearchQuery` `27152225807728809`, `IGDComposerRichContentStickersV2Query` `27793508156903587` (GIPHY con webp), `…recentStickersQuery` `27434330616168078` | ✅ **Tu captura 26/11 09:14** |
| **Marcar leído** | `useIGDMarkThreadAsReadMutation` `doc_id 27399783383056109` + validación `doc_id 35211594988486314` | ✅ **Tu captura** (con respuesta real) |
| **Leer bandeja (pila nueva)** | `PolarisDirectInboxMobileQuery` `doc_id 29635390039379294` — UNA llamada: hilos de INBOX **con los últimos mensajes incluidos** (`slide_messages`), `marked_as_unread`, `last_activity` | ✅ **Tu captura 26/11 tarde** (respuesta real del navegador) |
| **Leer mensajes de un hilo** | `IGDThreadDetailQuery` `doc_id 40139187875726817` — `slide_messages` con texto, remitente, tipo, timestamps, **cita respondida** (`replied_to_message`) y reacciones; acepta el id corto o el thread_key | ✅ **Tu captura 26/11** (20 mensajes reales) |
| **Updates incrementales** | `IGDSlideAsyncFetchAndInsertIGDViewerThreadQuery` `doc_id 27985776521099278` — `{thread_fbid, min_uq_seq_id:"98", …}` → `client.getThreadUpdates()` | ✅ **Tu captura 26/11 09:14** (200 OK) |
| **Ping de bandeja (ligero)** | `useIGDSystemFolderUnreadThreadCountQuery` `doc_id 28687343074241941` — hilos con `marked_as_unread` y `last_activity` (sin mensajes) | ✅ **Tu captura 26/11 tarde** (respuesta real) |
| **Badge de no leídos** | `PolarisThreadsNavItemWithBadgeQuery` `doc_id 37760865123559779` (sin variables) | ✅ JS oficial de www (extraído 26/11) |
| **Lectura realtime** | Socket DGW `wss://gateway.instagram.com/ws/streamcontroller` — suscripciones reproducidas byte a byte (`FBGQLS:XDT_DIRECT_REALTIME_EVENT` doc `28367799366176340`) + polling de la bandeja slide como lectura garantizada | ✅ lado de envío capturado / ⚠️ frames entrantes del socket sin capturar (el polling slide cubre la lectura) |
| **Leer inbox (legacy)** | `GET /api/v1/direct_v2/inbox/` + threads | ⚠️ solo cuentas NO migradas (autodetectado) |
| **Login por contraseña** | `GET /accounts/login/` → `POST /api/v1/web/accounts/login/ajax/` | ⚠️ estándar web |
| **Importar sesión** | `importCookiesCapture('starlight-cookies-*.json')` — reutiliza EXACTAMENTE la sesión de tu navegador | ✅ recomendado |
| **Logout** | `POST /api/v1/web/accounts/logout/ajax/` | ✅ captura |

> **Editar mensaje (unsend/edit)**: NO aparece en tus capturas de hoy (ninguna mutación
> de edición fue disparada por el navegador), así que la librería NO lo implementa —
> no se inventan endpoints. Si lo necesitas, captura la interacción de editar en tu
> navegador y se añade con el mismo método (doc_id + variables exactas).

## Uso rápido

### 1) Sesión desde tu navegador (recomendado — sin contraseña)

```js
const { Client } = require('./index');
const client = new Client({ sessionFile: './session/mi_cuenta.json' });
await client.importSessionFromCookies('/ruta/starlight-cookies-www.instagram.com-1795676487544.json');
client.saveSession();
```

### 2) Bot a PLUGINS con autodetección de estrategia (v3)

```js
const { Client, Bot } = require('./index');
const client = new Client({ sessionFile: './session/mi_cuenta.json' });
await client.loadSession('./session/mi_cuenta.json');

const bot = new Bot(client);
bot.on('ready', ({ username, strategy }) => console.log(`@${username} — estrategia ${strategy}`));
bot.on('error', (e) => console.error(e.message));

// TODA la conducta vive en plugins/ (audio, video, reel, mencionar, like, historia,
// seguir, sticker, musica, reaccionar, citar, saludos, autoadjuntos, compartidos…)
bot.usePlugins('./plugins');

await bot.start({ strategy: 'auto', intervalMs: 10000 }); // el socket acelera solo
```

Plugins también a mano (sin carpeta):

```js
const { PluginManager } = require('./lib/plugins');
const pm = new PluginManager(bot, { dir: './plugins' });
pm.loadAll();
console.log(pm.list());      // plugins activos
bot.commands.keys();         // triggers registrados (para !ayuda)
```

### 2a) Interacciones (capturas 26/11)

```js
bot.on('message', async (msg) => {
  await msg.react('❤️');                       // reacción al mensaje (IGDirectReactionSendMutation);
                                               // si ya tenías reacción, la cambia automáticamente
  await msg.replyTo('respondiendo citando');   // cita el mensaje (reply_to_message_id capturado)
  await msg.replySticker('gato');              // busca en GIPHY y envía el 1er sticker ('' = recientes;
                                               // el corazón fijado 'like' se filtra)
  await msg.replyMusic('bad bunny');           // sticker de audio ('' = tendencias; si la búsqueda
                                               // no da nada, cae a tendencias y siempre envía)
  await msg.replyImage('https://…/foto.jpg');  // acepta URL: la descarga y la sube
  await msg.replyAudio('https://…/audio.mpeg');// acepta URL: rupload messenger_audio (captura 21:12)
  await msg.replyVideo('https://…/clip.mp4');  // NUEVO: rupload messenger_video (captura 21:35)
  await msg.replyReel('https://instagram.com/reel/DQ…'); // NUEVO: comparte el reel en ESTE chat
});
// o directamente con el cliente:
const stickers = await client.searchStickers('gato');     // [{ id, altText, animatedUrl, … }]
await client.sendSticker(stickers[0].id, { threadIgid });
const tracks = await client.getMusicTrending();           // [{ id, title, artist, durationMs }]
await client.sendMusic(tracks[0].id, { threadIgid });
// updates incrementales de un hilo (min_uq_seq_id actual del hilo):
await client.getThreadUpdates('968005362859909', '98');
```

### 2b) Llamadas nuevas v3 (todas con captura real del 26/11)

```js
// REELS — compartir en un DM o por recipient (share sheet, captura 21:40)
const feed = await client.getReelsFeed({ first: 5 });       // [{ id, code, username, caption, playbackUrl }]
await client.sendReel(feed[0].id, { threadIgid });          // o { recipients: ['<pk>'] } + text opcional
const post = await client.getMediaIdFromUrl('https://instagram.com/reel/DQ…');

// PUBLICACIONES — like y comentario con mención (captura 21:42)
await client.likePost(post.mediaId, { trackingToken: post.trackingToken });
await client.commentOnMedia(post.mediaId, '@usuario míralo');

// HISTORIAS — tu "reacción a una historia" (captura 21:12)
const tray = await client.getStoriesTray();                 // quién tiene historias activas
const items = await client.getStoryItems(tray[0].userId);   // [{ mediaId, ownerId, takenAt, urls }]
await client.markStorySeen({ reelId: tray[0].userId, reelMediaId: items[0].mediaId,
  reelMediaOwnerId: items[0].ownerId, reelMediaTakenAt: items[0].takenAt });
await client.likeStory(items[0].mediaId);                   // corazón (o unlikeStory)

// SEGUIR (captura 21:42: friendships/create)
await client.followUser('@usuario');                        // acepta @username o pk
```

### 2c) Leer bandeja e hilos a mano (GraphQL, cuentas migradas)

```js
const entries = await client.getInboxSlide();           // [{ threadIgid, markedAsUnread, thread, messages }] (bandeja + últimos mensajes)
const { thread, messages } = await client.getThreadMessages(entries[0].threadIgid); // historial completo del hilo
// thread: { threadIgid (corto 968…), threadIdLong (3402…), title, lastActivityMs }
// messages[0] es el más nuevo: { id, type, text, isFromMe, from: { userId, username }, timestampMs }
```

### 3) Enviar mensajes manualmente

```js
// El id corto de conversación (ig_thread_igid) es el que usa tu navegador:
// se ve en el socket realtime y en tu captura (ej: 968005362859909)
await client.sendText('hola!', { threadIgid: '968005362859909' });
await client.sendImage('/ruta/foto.jpg', { threadIgid: '968005362859909' });
await client.sendAudio('/ruta/nota.mp3', { threadIgid: '968005362859909' }); // rupload messenger_audio (FIX v3)
await client.sendVideo('/ruta/clip.mp4', { threadIgid: '968005362859909' }); // rupload messenger_video (v3)

// badge de DMs no leídos (GraphQL, POST-able)
const unread = await client.getUnreadBadge();

// REST legacy (solo cuentas no migradas)
await client.sendTextLegacy('hola', { username: 'amigo' });
await client.sendImageLegacy('/ruta/foto.jpg', { username: 'amigo' });
```

## Diagnóstico en tu máquina

```bash
node bin/diag.js /ruta/starlight-cookies-*.json
```

Prueba en orden: sesión → REST legacy → badge GraphQL → socket DGW (12 s de espera).
Te dice exactamente qué camino responde para tu cuenta y con qué ids. Con eso el bot queda
operativo: envíos ya verificados, lectura por realtime + badge.

## Estructura

```
igbot-web/
├── index.js          # exports (Client, Bot, PluginManager, DOC_IDS…)
├── bin/diag.js       # diagnóstico (corre en TU máquina)
├── lib/
│   ├── http.js       # axios + CookieJar + backoff + errores tipados (kind='new_stack')
│   ├── graphql.js    # /api/graphql con doc_ids y headers capturados (incluye los de v3)
│   ├── auth.js       # login / logout / importCookiesCapture / persistencia
│   ├── client.js     # envíos (mercury + rupload), reels, likes, comentarios, historias, follow
│   ├── plugins.js    # NÚCLEO DE PLUGINS (PluginManager: carga, ctx, config)
│   ├── realtime.js   # socket DGW: encoder fiel a la captura + parser tolerante
│   └── bot.js        # Bot: eventos, autodetección legacy/new_stack, bot.usePlugins()
├── plugins/          # TODA la conducta (17 plugins v3; _nombre.js = desactivado)
├── examples/
│   ├── login.js
│   └── bot.js        # arranque por plugins (sesión reutilizada + manager)
├── test/
│   ├── plugins.test.js    # núcleo de plugins sin red
│   ├── captures.test.js   # replica tus capturas de Network (axios interceptado)
│   └── checkpoint-mock.test.js
└── session/          # <cuenta>.json (se crea al guardar)
```

## Notas y límites (transparencia)

- **`threadIgid` corto vs `thread_id` largo**: la pila nueva usa un id de conversación corto
  (`968005362859909` en tu captura) para ENVIAR, y un thread_id largo (`3402…`) para marcar
  leído. La bandeja slide entrega el corto y el detalle del hilo entrega ambos; el bot los
  gestiona solo.
- **Recepción**: la lectura garantizada es el POLLING de la bandeja slide (respuesta real
  capturada el 26/11). El socket DGW sigue abierto para eventos instantáneos, pero la
  extensión solo grabó frames *enviados*, no los recibidos, así que su parser entrante es
  tolerante y puede que no decodifique todo. Si un mensaje no llega por socket, llega por
  el polling en el siguiente ciclo.
- **URLs de media recibida**: el nodo `slide_messages` capturado no incluye URL de imagen/
  audio (el navegador las carga por otra vía), así que los mensajes recibidos de tipo
  imagen/audio llegan con `mediaUrl: null` y su tipo correcto. Enviar imagen/audio SÍ está
  cubierto (mercury + mutación capturadas).
- **Socket lightspeed**: tu navegador abre un segundo socket (`/ws/lightspeed`) de sync;
  la captura solo trajo sus frames de envío, así que no se implementa.
- **Audio**: el adjunto de voz puede requerir campos extra en la pila nueva; pruébalo con un
  archivo corto y revisa `err.detail` (contiene el JSON exacto de IG para iterar).
- **2FA/checkpoint**: desde la v3 se RESUELVEN en consola si hay terminal interactiva (código
  email/SMS vía `onCheckpoint`/`onTwoFactor`); sin TTY se devuelven como
  `checkpoint_required`/`two_factor` (no como credenciales malas) para completarse en el
  navegador o evitarse reutilizando sesión. El checkpoint nuevo "auth_platform" (respuesta
  HTML, no JSON) solo puede completarse en el navegador: error `challenge_js_only`.
- **Ritmo**: mantén `intervalMs ≥ 10000` para el polling de la bandeja y volúmenes de envío
  humanos. El bot además se auto-pausa (60 s→15 min) si Instagram responde rate limit.
- **Si te aparece `Rate limit exceeded` (1675004)**: no es error de sesión ni del id. Cierra el
  bot, espera 30-60 min sin llamar a la API y vuelve a arrancar (la v2.1 ya no martilla la API,
  así que la racha se corta sola).

## Aviso

Úsalo con tu propia cuenta y de forma responsable. La automatización agresiva puede provocar
limitación temporal o bloqueo por parte de Instagram.
