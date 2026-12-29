const { Client, EP, RUPLOAD_BASE, slideContentType, extractSharedMediaId, shortcodeToMediaId } = require('./lib/client');
const { Bot } = require('./lib/bot');
const { PluginManager } = require('./lib/plugins');
const { DGWRealtime } = require('./lib/realtime');
const auth = require('./lib/auth');
const http = require('./lib/http');
const { DOC_IDS } = require('./lib/graphql');
const { LoginGuard } = require('ig-socket/src/core/login-guard');
const { interactiveLoginHandlers, ask } = require('./lib/interactive-login');

module.exports = {
  Client,
  Bot, 
  PluginManager,
  DGWRealtime,
  InstagramError: http.InstagramError,
  CookieJar: http.CookieJar,
  LoginGuard,
  interactiveLoginHandlers,
  ask,
  auth,
  EP,
  RUPLOAD_BASE,
  DOC_IDS,
  shortcodeToMediaId,
  helpers: { slideContentType, extractSharedMediaId },
  makeIGSocket: require('ig-socket').makeIGSocket,
}
if (require.main === module) require('./lib/launcher').run();
