'use strict';
// The phone's stand-in for what the desktop app gives the interface: storage, files, and the shared list over the web.
window.Brush = { start() {}, set() {} };
window.api = (() => {
  const cfg = window.CFG, T = window.TEST_CLOUD || '', AUTH = T ? T + '/auth' : 'https://identitytoolkit.googleapis.com', TOKEN = T ? T + '/token' : 'https://securetoken.googleapis.com', DB = `${T ? T + '/db' : 'https://firestore.googleapis.com'}/v1/projects/${cfg.projectId}/databases/(default)/documents`, ROOT = `projects/${cfg.projectId}/databases/(default)/documents`, MOODLE = 'https://md.hit.ac.il';
  const PART = 900 * 1024, MAX = 20 * 1024 * 1024, fail = code => Object.assign(new Error(code), { code }), S = s => ({ stringValue: s }), okSid = s => /^[a-f0-9]{32}$/.test(s), okId = s => /^[\w.-]{1,90}$/.test(s), need = (...c) => { if (!c.every(Boolean)) throw fail('other'); };
  let me = null, fresh = null;
  async function http(url, { token, body } = {}) {
    let r, j; try { r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) }); j = await r.json().catch(() => ({})); } catch { throw fail('net'); }
    if (r.ok) return j; const e = (Array.isArray(j) ? j[0] : j)?.error || {}, m = `${e.status || ''} ${e.message || ''}`;
    if (/ADMIN_ONLY_OPERATION|OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(m)) throw fail('anon'); if (/TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN/.test(m)) throw fail('lost'); if (r.status === 429 || /RESOURCE_EXHAUSTED/.test(m)) throw fail('quota'); if (/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(m) || r.status === 409) throw fail('race'); if (r.status === 403) throw fail('denied'); if (r.status === 404) throw fail('missing'); if (r.status === 401) throw fail('auth'); if (r.status >= 500) throw fail('net'); throw fail('other');
  }
  async function signIn() {
    if (me && me.until > Date.now() + 60000) return me.token; if (fresh) return fresh;
    fresh = (async () => { const saved = JSON.parse(localStorage.getItem('e59-id') || 'null');
      if (saved?.refresh) { const j = await http(`${TOKEN}/v1/token?key=${cfg.apiKey}`, { body: { grant_type: 'refresh_token', refresh_token: saved.refresh } }); me = { uid: j.user_id, token: j.id_token, refresh: j.refresh_token, until: Date.now() + j.expires_in * 1000 }; }
      else { const j = await http(`${AUTH}/v1/accounts:signUp?key=${cfg.apiKey}`, { body: { returnSecureToken: true } }); me = { uid: j.localId, token: j.idToken, refresh: j.refreshToken, until: Date.now() + j.expiresIn * 1000 }; }
      localStorage.setItem('e59-id', JSON.stringify({ uid: me.uid, refresh: me.refresh })); return me.token; })(); try { return await fresh; } finally { fresh = null; }
  }
  const call = async (p, body) => { const token = await signIn(); try { return await http(DB + p, { token, body }); } catch (e) { if (e.code !== 'auth') throw e; me.until = 0; return http(DB + p, { token: await signIn(), body }); } }, commit = writes => call(':commit', { writes });
  async function join(sid) {
    need(okSid(sid)); await signIn(); try { await call(`/spaces/${sid}`); return { sid }; } catch (e) { if (!['denied', 'missing'].includes(e.code)) throw e; }
    try { await commit([{ update: { name: `${ROOT}/spaces/${sid}`, fields: { open: { booleanValue: false } } }, updateMask: { fieldPaths: ['open'] }, updateTransforms: [{ fieldPath: 'members', appendMissingElements: { values: [S(me.uid)] } }], currentDocument: { exists: true } }]); } catch (e) { throw ['denied', 'missing', 'race'].includes(e.code) ? fail('code') : e; } return { sid };
  }
  async function open(sid, on) { need(okSid(sid)); await commit([{ update: { name: `${ROOT}/spaces/${sid}`, fields: { open: { booleanValue: !!on } } }, updateMask: { fieldPaths: ['open'] }, currentDocument: { exists: true } }]); return {}; }
  async function pull(sid, since) {
    need(okSid(sid)); const r = await call(`/spaces/${sid}:runQuery`, { structuredQuery: { from: [{ collectionId: 'items' }], ...(since ? { where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN', value: { timestampValue: since } } } } : {}), orderBy: [{ field: { fieldPath: 'at' }, direction: 'ASCENDING' }] } });
    const docs = (Array.isArray(r) ? r : []).filter(x => x.document).map(({ document: d }) => ({ key: d.name.split('/').pop(), d: d.fields.d.stringValue, ut: d.updateTime, at: d.fields.at.timestampValue })); return { docs, since: docs.at(-1)?.at || since || '' };
  }
  async function push(sid, list) {
    need(okSid(sid), list.every(x => okId(x.key))); const ut = {}; for (let i = 0; i < list.length; i += 100) { const part = list.slice(i, i + 100), r = await commit(part.map(x => ({ update: { name: `${ROOT}/spaces/${sid}/items/${x.key}`, fields: { d: S(x.d) } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: x.ut ? { updateTime: x.ut } : { exists: false } }))); part.forEach((x, n) => ut[x.key] = r.writeResults[n].updateTime || r.commitTime); } return { ut };
  }
  // File contents stay in the phone's own database.
  const idb = new Promise((ok, no) => { const q = indexedDB.open('eleven59', 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), store = async (mode, f) => { const db = await idb; return new Promise((ok, no) => { const q = f(db.transaction('files', mode).objectStore('files')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }, read = id => store('readonly', s => s.get(id)), write = (id, v) => store('readwrite', s => s.put(v, id));
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  async function up(sid, id) { need(okSid(sid), okId(id)); const f = await read(id); if (!f) return { gone: true }; const b = new Uint8Array(f.data); if (b.length > MAX) return { big: true }; const n = Math.max(1, Math.ceil(b.length / PART)); for (let i = 0; i < n; i++) await commit([{ update: { name: `${ROOT}/spaces/${sid}/blobs/${id}_${i}`, fields: { b: { bytesValue: b64(b.subarray(i * PART, (i + 1) * PART)) } } } }]); return { up: n }; }
  async function down(sid, id, n) { need(okSid(sid), okId(id), n > 0 && n <= 24); const a = []; for (let i = 0; i < n; i++) a.push(Uint8Array.from(atob((await call(`/spaces/${sid}/blobs/${id}_${i}`)).fields.b.bytesValue || ''), c => c.charCodeAt(0))); await write(id, { data: await new Blob(a).arrayBuffer(), type: '' }); return {}; }
  const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', heic: 'image/heic', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip', txt: 'text/plain' };
  const pick = () => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = async () => { const out = []; for (const f of i.files) { const ext = (/\.[A-Za-z0-9]{1,10}$/.exec(f.name) || [''])[0], id = crypto.randomUUID() + ext; await write(id, { data: await f.arrayBuffer(), type: f.type }); out.push({ id, name: f.name, size: f.size }); } ok(out); }; i.oncancel = () => ok([]); i.click(); });
  async function show(id, name) {
    const f = await read(id); if (!f) return 'missing'; const ext = (id.split('.')[1] || '').toLowerCase(), file = new File([f.data], name || id, { type: f.type || TYPES[ext] || 'application/octet-stream' });
    const give = async () => { if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }); const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
    try { await give(); } catch (e) { if (e.name === 'NotAllowedError') toast('הקובץ מוכן', () => give().catch(() => {}), 'פתיחה'); else if (e.name !== 'AbortError') return 'fail'; } return '';
  }
  const safe = f => async (...a) => { try { return await f(...a); } catch (e) { return { error: e.code || 'other' }; } }, sys = matchMedia('(prefers-color-scheme: dark)'); let theme = 'system';
  const paintTheme = () => { const d = theme === 'dark' || (theme === 'system' && sys.matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]').content = d ? '#0E1C26' : '#F6FAFA'; setTimeout(() => { try { Art.live(S_()); } catch { /* not drawn yet */ } }); }, S_ = () => window.__live !== false; sys.addEventListener('change', paintTheme);
  const go = u => { window.open(u, '_blank'); };
  return { phone: true, load: async () => { await window.phoneReady; try { return JSON.parse(localStorage.getItem('e59')); } catch { return null; } }, save: async s => { window.__live = s.set.live; localStorage.setItem('e59', JSON.stringify(s)); }, theme: async t => { theme = t; paintTheme(); }, paint: () => Promise.all([0, 1, 2, 3].map(i => fetch(`assets/p${i}.png`).then(r => r.arrayBuffer()))),
    notify: async () => false, copy: t => navigator.clipboard.writeText(t), pick, drop: async () => [], has: async id => !!await read(id), open: show, cCreate: async () => ({ error: 'other' }), cJoin: safe(join), cOpen: safe(open), cPull: safe(pull), cPush: safe(push), cUp: safe(up), cDown: safe(down),
    mOut: async () => {}, mWeb: (k, id) => /^\d{1,12}$/.test(id) && go(`${MOODLE}/mod/assign/view.php?id=${id}`), mSee: u => { if (new URL(u).origin === MOODLE) go(u); } };
})();
