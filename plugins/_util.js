export async function runSafe(msg, label, fn) {
  try {
    return await fn();
  } catch (e) {
    const detail = e && e.detail && !(typeof e.detail === 'string' && /^\s*</.test(e.detail)) ? ` — ${JSON.stringify(e.detail).slice(0, 200)}` : '';
    console.error(`🚩 plugin:${label} fallo : ${e && e.message ? e.message : String(e)}${detail}`)
    throw e;
  }
}

export function isUrl(s) {
  return typeof s === 'string' && /^https?:\/\//i.test(s.trim());
}

export function cleanUsername(s) {
  return String(s || '').trim().replace(/^@/, '');
}
