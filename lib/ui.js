const useColor = !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);
const rgb = (r, g, b) => (useColor ? `\x1b[38;2;${r};${g};${b}m` : '')
const RESET = useColor ? '\x1b[0m' : ''
const BOLD = useColor ? '\x1b[1m' : ''
const DIM = useColor ? '\x1b[2m' : ''

const C = {
  red: rgb(255, 40, 60),
  darkRed: rgb(170, 20, 40),
  white: rgb(255, 255, 255),
  gray: rgb(150, 150, 160),
  green: rgb(80, 220, 120),
  yellow: rgb(255, 205, 80),
  cyan: rgb(90, 200, 255),
  magenta: rgb(240, 110, 200),
}
const paint = (color, s) => `${color}${s}${RESET}`

const LOGO = String.raw`
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀   ⠀⠀⠀⠀⠀⠀⢀⡀⢀⣀⣀⣀⣀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣴⣾⣿⡿⠟⠻⣿⣿⣿
⣦⣤⣄⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣼⣿⠿⠟⢋⣠⣴⣾⣿⣿⣿
⣿⣿⣿⣿⣿⣶⣦⣄⣠⠶⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠀⠀⣽⣶⣾⣿⣿⣿⣿⣿⣿⣿
⠀⠀⠉⠉⠙⠛⠻⣿⣿⣧⡐⠢⠤⣀⣀⠀⠀⡄⠄⠀⢀⣤⣾⠂⣀⡠⠴⠒⠁⣰⣿⣿⠏⠉⠀⠀⠀⢠⣿⣿
⠀⠀⠀⠀⠀⠀⠀⠀⢻⣿⣷⡄⠀⠀⠀⠉⠉⠙⢻⠋⠉⠛⠉⠉⠀⠀⠀⢀⣼⣿⣿⡿⠀⠀⠀⠀⣴⣾⣿⣿
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠻⣿⣿⣦⠀⠀⠀⠀⠀⠊⠀⠀⠀⠀⠀⠀⠀⠀⢸⣿⣏⡿⠁⠀⠀⠀⠀⠈⠛⢿⣿
⠀⠀⠀⠀⠀⠀⠀⠀⠀⢤⣽⣿⡿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠹⣿⣿⡀⠀⠀⠀⠀⠀⠀⠀⠀⠉
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀`.replace(/^\n/, '')

function printLogo() {
  const lines = LOGO.split('\n');
  const n = lines.length;
  const out = lines.map((line, i) => {
    const t = i / (n - 1);
    let r, g, b;
    if (t < 0.5) {
      const k = t / 0.5;
      r = 255;
      g = Math.round(255 - 215 * k);
      b = Math.round(255 - 195 * k);
    } else {
      const k = (t - 0.5) / 0.5;
      r = Math.round(255 - 95 * k);
      g = Math.round(40 - 20 * k);
      b = Math.round(60 - 20 * k);
    }
    return `${rgb(r, g, b)}${line}${RESET}`;
  });
  console.log(out.join('\n'));
}

function ts() {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return paint(C.gray, `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`);
}

const TAGS = {
  ok: [C.green, 'OK  '],
  info: [C.cyan, 'INFO'],
  warn: [C.yellow, 'WARN'],
  err: [C.red, 'ERR '],
  msg: [C.white, 'MSG '],
  plugin: [C.magenta, 'PLUG'],
  sys: [C.red, 'BOT '],
};

function line(kind, text) {
  const [color, label] = TAGS[kind] || TAGS.info;
  const out = `${ts()} ${DIM}│${RESET} ${BOLD}${color}${label}${RESET} ${DIM}│${RESET} ${text}`;
  (kind === 'err' ? console.error : console.log)(out);
}

const ok = (t) => line('ok', t);
const info = (t) => line('info', t);
const warn = (t) => line('warn', t);
const err = (t) => line('err', t);
const sys = (t) => line('sys', t);

const pluginLogger = {
  log: (tag, ...args) => {
    const name = String(tag).replace(/^\[plugin:|\]$/g, '');
    line('plugin', `${paint(C.magenta, name)} ${paint(C.gray, '›')} ${args.join(' ')}`);
  },
  warn: (...a) => warn(a.join(' ')),
  error: (...a) => err(a.join(' ')),
  info: (...a) => info(a.join(' ')),
};

function incoming(type, from, text) {
  line('msg', `${paint(C.gray, `[${type}]`)} ${BOLD}${C.red}@${from}${RESET} ${paint(C.gray, '›')} ${text}`);
}

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

function wrap(items, width, sep = ' ') {
  const sepLen = strip(sep).length;
  const lines = [];
  let cur = '';
  let curLen = 0;
  for (const it of items) {
    const len = strip(it).length;
    if (cur && curLen + sepLen + len > width) {
      lines.push(cur);
      cur = it;
      curLen = len;
    } else {
      cur = cur ? `${cur}${sep}${it}` : it;
      curLen = cur ? curLen + (curLen ? sepLen : 0) + len : len;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function banner({ account, plugins, commands }) {
  const cols = Math.max(40, Math.min((process.stdout.columns || 80) - 4, 76));
  const pad = '  ';
  const kv = (k, v) => `${pad}${C.red}🍟${RESET} ${paint(C.gray, k.padEnd(10))}${BOLD}${C.white}${v}${RESET}`;
  console.log(`${pad}${BOLD}${C.green}🍟${RESET} ${BOLD}${C.white}Conectado${RESET}`);
  console.log(`${pad}${paint(C.darkRed, '━'.repeat(Math.min(cols, 44)))}`);
  console.log(kv('Cuenta', `@${account}`));
  console.log(kv('Plugins', `${plugins.length}`));
  console.log(kv('Comandos', `${commands.length}`));
  console.log('');
  const sep = ` ${paint(C.darkRed, '·')} `;
  for (const l of wrap(commands.map((c) => paint(C.red, c)), cols - 2, sep)) console.log(`${pad}${l}`);
}

module.exports = { C, paint, BOLD, DIM, RESET, printLogo, line, ok, info, warn, err, sys, pluginLogger, incoming, banner, useColor }
