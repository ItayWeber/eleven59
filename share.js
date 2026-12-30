'use strict';
// Keeps this computer's list and the shared one equal. Every change is compared with the last version both sides agreed on,
// so two people can edit different parts of the same task and nothing is lost.
const Share = (() => {
  const MSG = { net: 'אין חיבור. השינויים יישלחו כשהאינטרנט יחזור.', anon: 'ב‑Firebase עוד לא הופעלה כניסה אנונימית (Anonymous).', denied: 'השרת לא נתן גישה. צריך לבדוק שכללי הגישה פורסמו ב‑Firebase.', quota: 'הגענו למגבלה היומית של השרת. הסנכרון ימשיך לבד מאוחר יותר.', lost: 'החיבור של המחשב הזה לשיתוף אבד. צריך להצטרף שוב עם קוד.', code: 'הקוד לא נכון, או שכבר השתמשו בו. אפשר לבקש קוד חדש.', other: 'משהו השתבש בשיתוף. ננסה שוב בעוד רגע.' };
  let busy = false, again = false, timer = 0, kickT = 0, full = 0, touched = Date.now(), wait = 0, stale = false;
  const on = () => !!S.share?.sid, other = () => S.share.role === 'a' ? 'b' : 'a', abs = o => o === 'me' ? S.share.role : o === 'partner' ? other() : o || '', loc = o => o === S.share.role ? 'me' : o === other() ? 'partner' : o === 'both' ? 'both' : '';
  const taskKey = t => t.uid ? t.uid.replace(':', '-') : t.id, courseKey = c => c.mid ? 'course-' + c.mid : c.id, fileKey = f => f.url ? Parse.key(f.url) : f.id, J = JSON.stringify;
  const taskDoc = t => { const each = t.mode === 'each', c = course(t.course), r = S.share.role; for (const s of t.steps) s.i ||= uid();
    return { k: 't', uid: t.uid || '', title: t.title, notes: t.notes || '', date: t.date || '', time: t.time || '', course: c ? courseKey(c) : '', week: t.week || '', owner: abs(t.owner), mode: each ? 'each' : 'together', done: each ? 0 : t.done || 0, da: each ? (r === 'a' ? t.done : t.pdone) || 0 : 0, db: each ? (r === 'b' ? t.done : t.pdone) || 0 : 0,
      steps: t.steps.map(s => ({ i: s.i, s: s.s, x: s.x ? 1 : 0 })), files: t.files.map(f => ({ i: fileKey(f), id: f.url ? '' : f.id, name: f.name, url: f.url || '', from: f.from || '', up: f.up || 0, by: f.by || (f.url ? '' : r) })), edited: [...(t.edited || [])].sort(), gone: [...(t.gone || [])].sort() }; };
  function docs() {
    const m = new Map(); for (const c of S.courses) m.set(courseKey(c), { k: 'c', name: c.name, mid: c.mid || '' }); for (const t of S.tasks) if (!t.demo) m.set(taskKey(t), taskDoc(t)); m.set('person-' + S.share.role, { k: 'p', name: S.me, you: S.partner }); return m;
  }
  const eq = (a, b) => J(a) === J(b);
  function mergeList(L, B, R) {
    if (typeof (L[0] ?? R[0] ?? B[0]) === 'string') { const had = new Set(B); return [...new Set([...R, ...L])].filter(x => !(had.has(x) && !(L.includes(x) && R.includes(x)))).sort(); }
    const by = l => new Map(l.map(x => [x.i, x])), l = by(L), b = by(B), r = by(R), out = []; for (const i of new Set([...R.map(x => x.i), ...L.map(x => x.i)])) { const x = l.get(i), y = r.get(i), z = b.get(i); if (z && (!x || !y)) continue; if (!x || !y) { out.push(x || y); continue; } const o = { ...y }; for (const k in x) if (!eq(x[k], z?.[k]) && eq(y[k], z?.[k])) o[k] = x[k]; if (y.up || x.up) o.up = y.up || x.up; out.push(o); } return out;
  }
  function merge(L, B, R) { if (!L || R.del || L.del) return R; B = B && !B.del ? B : {}; const o = {}; for (const k in R) o[k] = Array.isArray(R[k]) ? mergeList(L[k] || [], B[k] || [], R[k]) : !eq(L[k], B[k]) && k in B && eq(R[k], B[k]) ? L[k] : R[k]; return o; }
  // What comes from the server is checked before it touches the list.
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', okKey = k => /^[\w-]{1,80}$/.test(k), arr = x => Array.isArray(x) ? x : [], num = x => Number.isFinite(+x) ? +x : 0;
  function clean(d) {
    if (!d || typeof d !== 'object') return null; if (d.k === 'c') return { k: 'c', name: str(d.name, 120), mid: /^\d{1,12}$/.test(d.mid) ? d.mid : '', ...(d.del ? { del: true } : {}) }; if (d.k === 'p') return { k: 'p', name: str(d.name, 30), you: str(d.you, 30) }; if (d.k !== 't') return null; const u = /^assign:\d{1,12}$/.test(d.uid) ? d.uid : ''; if (d.del) return { k: 't', uid: u, del: true };
    return { k: 't', uid: u, title: str(d.title, 400), notes: str(d.notes, 20000), date: /^\d{4}-\d\d-\d\d$/.test(d.date) ? d.date : '', time: /^\d\d:\d\d$/.test(d.time) ? d.time : '', course: okKey(d.course) ? d.course : '', week: num(d.week) || '', owner: ['a', 'b', 'both'].includes(d.owner) ? d.owner : '', mode: d.mode === 'each' ? 'each' : 'together', done: num(d.done), da: num(d.da), db: num(d.db),
      steps: arr(d.steps).filter(s => okKey(s?.i)).map(s => ({ i: s.i, s: str(s.s, 200), x: s.x ? 1 : 0 })), files: arr(d.files).filter(f => f && typeof f.i === 'string' && (f.url ? /^https?:\/\//.test(f.url) : /^[a-f0-9-]{36}(\.[A-Za-z0-9]{1,10})?$/.test(f.id))).map(f => ({ i: str(f.i, 600), id: str(f.id, 60), name: str(f.name, 300), url: str(f.url, 600), from: ['week', 'unit', 'name'].includes(f.from) ? f.from : '', up: num(f.up), by: ['a', 'b'].includes(f.by) ? f.by : '' })), edited: arr(d.edited).filter(x => typeof x === 'string'), gone: arr(d.gone).filter(x => typeof x === 'string') };
  }
  function putCourse(key, d) {
    let c = S.courses.find(c => courseKey(c) === key); if (d.del) { if (c) { S.courses = S.courses.filter(x => x !== c); for (const t of S.tasks) if (t.course === c.id) t.course = ''; } return; }
    if (!c) c = S.courses.find(c => c.name === d.name && !S.share.base[courseKey(c)] && (!c.mid || !d.mid));
    if (!c) S.courses.push(c = { id: key, name: d.name }); else if (!d.mid && !c.mid && c.id !== key) { for (const t of S.tasks) if (t.course === c.id) t.course = key; if (view.id === c.id) view.id = key; c.id = key; } c.name = d.name; if (d.mid) c.mid = d.mid;
  }
  function putTask(key, d, news) {
    let t = S.tasks.find(t => taskKey(t) === key); if (d.del) { if (d.uid && !S.hidden.includes(d.uid)) S.hidden.push(d.uid); if (t) S.tasks.splice(S.tasks.indexOf(t), 1); return; } if (d.uid) S.hidden = S.hidden.filter(u => u !== d.uid);
    const r = S.share.role, mine = d.mode === 'each' ? d['d' + r] : d.done, theirs = d.mode === 'each' ? d['d' + other()] : 0; if (!t) { t = { id: d.uid ? uid() : key, unseen: !mine && !late(d) && !(window.api.phone && !S.share.last), sent: false, steps: [], files: [] }; if (d.uid) t.uid = d.uid; S.tasks.push(t); if (t.unseen) news.fresh.push(t); } else if ((mine && !t.done && d.mode !== 'each') || (theirs && !t.pdone && d.mode === 'each')) news.done.push(t);
    const had = new Map(t.files.map(f => [fileKey(f), f])); Object.assign(t, { title: d.title, notes: d.notes, date: d.date, time: d.time, week: d.week, owner: loc(d.owner), mode: d.mode, done: mine, pdone: theirs, edited: d.edited, gone: d.gone, course: S.courses.find(c => courseKey(c) === d.course)?.id || '', steps: d.steps.map(s => ({ ...s })) });
    if (mine) t.unseen = false; t.files = d.files.map(f => { const h = had.get(f.i); return { ...(h || {}), id: h?.id || f.id || uid(), name: f.name, ...(f.url ? { url: f.url } : {}), ...(f.from ? { from: f.from } : {}), ...(f.up ? { up: f.up } : {}), ...(f.by ? { by: f.by } : {}) }; });
  }
  function apply(list, news) {
    const B = S.share.base, L = docs(), todo = list.filter(x => okKey(x.key) && B[x.key]?.ut !== x.ut).map(x => { try { return { ...x, r: clean(JSON.parse(x.d)) }; } catch { return { ...x, r: null }; } }).filter(x => x.r), ord = { c: 0, p: 1, t: 2 }; todo.sort((a, b) => ord[a.r.k] - ord[b.r.k]);
    for (const x of todo) { const base = B[x.key] ? JSON.parse(B[x.key].d) : null;
      // Deleted here since the last sync and not touched there: it stays deleted and goes up next.
      if (base && !base.del && !L.has(x.key) && !x.r.del && x.r.k !== 'p' && eq(base, x.r)) { B[x.key] = { d: J(x.r), ut: x.ut }; continue; }
      const l = L.get(x.key), m = x.key === 'person-' + S.share.role ? (S.me ? null : x.r) : merge(l, base, x.r);
      if (x.r.k === 'c') putCourse(x.key, m); else if (x.r.k === 'p') { if (x.key === 'person-' + other()) { S.share.joined = true; if (x.r.name) S.partner = x.r.name; if (!S.me && x.r.you) S.me = x.r.you; } else if (m?.name) S.me = m.name; } else putTask(x.key, m, news); B[x.key] = { d: J(x.r), ut: x.ut };
    } return todo.length;
  }
  function dirty() { const B = S.share.base, L = docs(), out = []; for (const [key, d] of L) { const s = J(d); if (B[key]?.d !== s) out.push({ key, d: s, ut: B[key]?.ut }); } for (const key in B) { if (L.has(key)) continue; const b = JSON.parse(B[key].d); if (!b.del && b.k !== 'p') out.push({ key, d: J({ k: b.k, ...(b.k === 't' ? { uid: b.uid } : { name: b.name, mid: b.mid }), del: true }), ut: B[key].ut }); } return out; }
  async function files() { for (const t of S.tasks) for (const f of t.files) if (!f.url && !f.up && !f.big && !t.demo && (!f.by || f.by === S.share.role)) { const r = await window.api.cUp(S.share.sid, f.id); if (r.error) throw r.error; if (r.up) f.up = r.up; else f.big = true; if (r.big) toast(`״${f.name}״ גדול מ‑20MB, ולכן הוא נשאר רק במחשב הזה`); } }
  async function tick(all) {
    if (!on()) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer); const H = S.share, news = { fresh: [], done: [] }; let n = 0, err = '';
    try {
      if (all || Date.now() - full > 9e5) { full = Date.now(); all = true; }
      for (let i = 0; ; i++) {
        const r = await window.api.cPull(H.sid, all ? '' : H.since); if (S.share !== H) return; if (r.error) throw r.error; n += apply(r.docs, news); H.since = r.since || H.since; if (n) save(true);
        await files(); if (S.share !== H) return; const out = dirty(); if (!out.length) break; const p = await window.api.cPush(H.sid, out); if (S.share !== H) return; if (p.error === 'race' && i < 4) { all = true; continue; } if (p.error) throw p.error; for (const x of out) H.base[x.key] = { d: x.d, ut: p.ut[x.key] }; save(true); break;
      } H.last = Date.now();
    } catch (e) { err = typeof e === 'string' ? e : 'other'; if (typeof e !== 'string') console.error(e); }
    busy = false; const text = err ? MSG[err] || MSG.other : '', shown = H.error !== text || n; H.error = text; wait = err ? Math.min((wait || 5000) * 2, err === 'quota' ? 18e5 : 6e4) : 0; if (err === 'quota') wait = 18e5; if (shown) { save(true); refresh(); } tell(news); plan(); if (again) { again = false; kick(); }
  }
  const quiet = () => dlg.open || typing() || document.querySelector('[data-busy]'); function refresh() { stale = !!quiet(); if (!stale) render(); }
  function tell({ fresh, done }) {
    if (fresh.length) { touched = Date.now(); if (S.set.newTask) window.api.notify(fresh.length === 1 ? { title: `${partner()} הוסיף מטלה`, body: `${fresh[0].title}. ${dueText(fresh[0])}` } : { title: `${fresh.length} מטלות חדשות ברשימה המשותפת`, body: fresh.slice(0, 3).map(t => t.title).join(', ') }); if (!document.hidden) toast(fresh.length === 1 ? `מטלה חדשה: ״${fresh[0].title}״` : `${fresh.length} מטלות חדשות ברשימה המשותפת`); }
    if (done.length) { if (S.set.pdone) window.api.notify({ title: `${partner()} סיים מטלה`, body: done.map(t => t.title).join(', ') }); if (!document.hidden) { Art.swap(); toast(`${partner()} סיים את ״${done[0].title}״`); } }
  }
  // Checks often while the app is in use and rarely when it is not, to stay far below the free daily limit.
  function plan() { clearTimeout(timer); if (on()) timer = setTimeout(tick, wait || (document.hidden || !document.hasFocus() ? 6e4 : Date.now() - touched < 6e5 ? 6000 : 3e4)); }
  function kick() { if (!on()) return; touched = Date.now(); clearTimeout(kickT); kickT = setTimeout(tick, 700); }
  const start = (sid, role) => { S.tasks = S.tasks.filter(t => !t.demo); S.courses = S.courses.filter(c => !DEMO.includes(c.name) || c.mid || S.tasks.some(t => t.course === c.id)); S.share = { sid, role, since: '', base: {}, last: 0, error: '', joined: false }; full = 0; wait = 0; };
  const code = role => `E59-${role}-${S.share.sid}`;
  async function invite() { const r = await window.api.cCreate(); if (r.error) return MSG[r.error] || MSG.other; start(r.sid, 'a'); save(true); await tick(true); return ''; }
  async function join(text) { const m = /E59-([ab])-([a-f0-9]{32})/.exec(text.trim()); if (!m) return 'זה לא קוד של Eleven59. הוא מתחיל ב‑E59.'; const r = await window.api.cJoin(m[2]); if (r.error) return MSG[r.error] || MSG.other; start(m[2], m[1]); save(true); await tick(true); return ''; }
  async function reopen() { const r = await window.api.cOpen(S.share.sid, true); return r.error ? MSG[r.error] || MSG.other : ''; }
  function leave() { S.share = null; clearTimeout(timer); save(true); }
  async function fetchFile(f) { if (await window.api.has(f.id)) return true; if (!f.up) { toast(`הקובץ נמצא רק במחשב של ${partner()}`); return false; } toast('מוריד את הקובץ...'); const r = await window.api.cDown(S.share.sid, f.id, f.up); if (r.error) { toast(MSG[r.error] || MSG.other); return false; } $('#toast').hidden = true; return true; }
  addEventListener('focus', () => { touched = Date.now(); if (on()) tick(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && on()) { touched = Date.now(); wait = 0; tick(); } }); addEventListener('online', () => { wait = 0; if (on()) tick(); }); addEventListener('pointerdown', () => { const idle = Date.now() - touched > 6e5; touched = Date.now(); if (idle && on()) tick(); });
  setInterval(() => { if (stale && !quiet()) refresh(); }, 700);
  return { on, tick, kick, invite, join, reopen, leave, code, fetchFile, merge, clean };
})();
