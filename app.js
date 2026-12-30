'use strict';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), uid = () => crypto.randomUUID();
const p2 = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, D = s => new Date(s + 'T00:00:00');
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'], MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const V = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5 5.6 10.5 11.5 3.8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const blank = () => ({ v: 1, me: '', partner: '', courses: [], tasks: [], hidden: [], moodle: { on: false, courses: [], last: 0, error: '', need: false, wait: [] }, set: { theme: 'system', newTask: true, before: true, pdone: false, live: true, brush: true }, sent: {}, share: null });
let S = blank(), view = { p: 'tasks', f: 'all' }, month = new Date(), undo = null, tT, syncing = false, saving = Promise.resolve();
const me = () => S.me || 'אני', partner = () => S.partner || 'השותף';
const who = o => o === 'me' ? me() : o === 'partner' ? partner() : o === 'both' ? 'שנינו' : 'טרם נקבע';
const save = raw => { if (raw !== true) Share.kick(); const c = structuredClone(S); saving = saving.then(() => window.api.save(c)).catch(() => toast('השמירה נכשלה. בדקו שיש מקום פנוי במחשב.')); return saving; };
const course = id => S.courses.find(c => c.id === id), task = id => S.tasks.find(t => t.id === id);
const short = d => { const x = D(d); return `${DAYS[x.getDay()]} ${x.getDate()}.${x.getMonth() + 1}`; };
const eff = t => { if (t.time !== '00:00') return t.date; const d = D(t.date); d.setDate(d.getDate() - 1); return iso(d); };
const daysTo = d => Math.round((D(d) - D(iso(new Date()))) / 864e5);
const late = t => t.date && new Date(`${t.date}T${t.time || '23:59'}:59`) < new Date();
const rel = t => { const n = daysTo(eff(t)); return late(t) ? 'הזמן עבר' : n === 0 ? 'היום' : n === 1 ? 'מחר' : n === 2 ? 'בעוד יומיים' : `בעוד ${n} ימים`; };
const urgent = t => t.date && !t.done && daysTo(eff(t)) <= 3;
const dueText = t => t.done ? `הושלם ${(d => `${d.getDate()}.${d.getMonth() + 1}, בשעה ${p2(d.getHours())}:${p2(d.getMinutes())}`)(new Date(t.done))}` : t.date ? `עד יום ${short(eff(t))}${t.time === '00:00' ? ', בחצות הלילה' : t.time ? `, בשעה ${t.time}` : ''}` : 'בלי תאריך סיום';
const byDue = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99');
const owns = t => Share.on() && t.mode === 'each' ? 'כל אחד לבד' : who(t.owner), theirs = t => Share.on() && t.mode === 'each' && t.pdone;
const isNew = t => t.unseen && !t.done;
const count = (n, one, many) => n === 1 ? one : `${n} ${many}`;

function row(t, showCourse) {
  const sub = [theirs(t) && `${partner()} סיים`, showCourse && course(t.course)?.name, t.week && `שבוע ${t.week}`, t.files.length && count(t.files.length, 'קובץ אחד', 'קבצים'), t.steps.length && `${t.steps.filter(s => s.x).length} מתוך ${t.steps.length} שלבים`].filter(Boolean).join(', ');
  return `<div class="t ${isNew(t) ? 'new' : ''}" data-id="${t.id}"><div class="ti" data-act="open" data-id="${t.id}"><button class="cb ${t.done ? 'on' : ''}" data-act="check" data-id="${t.id}" aria-label="${t.done ? 'החזרה לרשימה' : 'סימון כבוצעה'}: ${esc(t.title)}">${V}</button>
  <div><button class="nm" data-act="open" data-id="${t.id}" style="display:block;width:100%">${esc(t.title)}</button><div class="sub">${esc(sub) || '&nbsp;'}</div></div><span>${isNew(t) ? '<span class="tag nw">חדש</span>' : ''}</span><i></i>
  <div class="due ${urgent(t) ? 'urg' : ''}">${dueText(t)}${t.date && !t.done ? `<div class="sub">${rel(t)}</div>` : ''}</div><i></i><div class="row" style="gap:8px;flex-wrap:nowrap"><span class="tag" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(owns(t))}</span><span class="sub">${t.uid ? 'מהמודל' : 'ידני'}</span></div><span class="go"><b>לפרטים</b>${GO}</span></div></div>`;
}
const GO = '<svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M7 1 1.5 7 7 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>', BACK = GO.replace('M7 1 1.5 7 7 13', 'M1 1 6.5 7 1 13');
const cols = done => `<div class="th" aria-hidden="true"><span></span><span>שם המטלה</span><span></span><span></span><span>${done ? 'מתי הושלמה' : 'תאריך סיום ההגשה'}</span><span></span><span>מי מבצע</span><span></span></div>`;
let rows = l => cols(l.every(t => t.done)) + l.map(t => row(t)).join('');
const groups = list => S.courses.map(c => [c, list.filter(t => t.course === c.id)]).concat([[{ name: 'בלי קורס' }, list.filter(t => !course(t.course))]]).filter(g => g[1].length)
  .map(([c, l]) => `<section class="pn"><h2>${esc(c.name)}</h2>${rows(l)}</section>`).join('');

const pages = {
  tasks() {
    const open = S.tasks.filter(t => !t.done).sort(byDue), done = S.tasks.filter(t => t.done).sort((a, b) => b.done - a.done), nw = open.filter(isNew), f = view.f;
    const list = f === 'done' ? done : f === 'new' ? nw : f === 'me' ? open.filter(t => ['me', 'both'].includes(t.owner)) : f === 'partner' ? open.filter(t => ['partner', 'both'].includes(t.owner)) : open;
    const pill = (k, l) => `<button class="pill ${f === k ? 'on' : ''}" data-act="filter" data-f="${k}" aria-pressed="${f === k}">${esc(l)}</button>`;
    const msg = { all: S.tasks.length ? ['הכול גמור', 'אין מטלות פתוחות כרגע.'] : ['עוד אין מטלות', 'מוסיפים מטלה ראשונה, או מתחברים למודל והמטלות נכנסות לבד.'], new: ['אין מטלות חדשות', 'כאן יופיעו מטלות מהמודל שעוד לא פתחת.'], me: ['אין מטלות שלך', 'מטלות שאתה אחראי עליהן יופיעו כאן.'], partner: [`אין מטלות של ${partner()}`, 'בוחרים אחראי בתוך המטלה.'], done: ['עוד לא הושלמו מטלות', 'מסמנים מטלה בריבוע והיא עוברת לכאן.'] }[f];
    return `<div class="head"><h1>${f === 'done' ? 'מטלות שהושלמו' : 'המטלות שלנו'}</h1><button class="b1" data-act="add">הוספת מטלה</button></div>
    <div class="row" style="gap:8px">${pill('all', 'הכול')}${pill('new', `חדשות (${nw.length})`)}${pill('me', 'שלי')}${pill('partner', `של ${partner()}`)}${pill('done', `הושלמו (${done.length})`)}</div>
    ${S.moodle.on && S.moodle.need ? `<div class="note"><span>החיבור למודל פג. המטלות שכבר נכנסו נשארו.</span><button class="b3" data-act="mlogin">התחברות מחדש</button></div>` : S.moodle.on && S.moodle.error ? `<div class="note"><span>${esc(S.moodle.error)}</span><button class="b3" data-act="sync">ניסיון נוסף</button></div>` : ''}
    ${groups(list) || `<section class="pn empty"><h2>${esc(msg[0])}</h2><p class="muted">${esc(msg[1])}</p>${!S.tasks.length ? `<div class="row"><button class="b1" data-act="mlogin">התחברות למודל</button><button class="b2" data-act="add">הוספה ידנית</button>${Share.on() ? '' : '<button class="b2" data-act="go" data-p="settings">יש לי קוד מהשותף</button><button class="b2" data-act="demo">טעינת דוגמה</button>'}</div>` : ''}</section>`}`;
  },
  course() {
    const c = course(view.id); if (!c) { view = { p: 'tasks', f: 'all' }; return pages.tasks(); }
    const all = S.tasks.filter(t => t.course === c.id).sort(byDue), weeks = [...new Set(all.map(t => t.week).filter(Boolean))].sort((a, b) => a - b), l = all.filter(t => !view.w || t.week === view.w), o = l.filter(t => !t.done), d = l.filter(t => t.done), fs = [...l.flatMap(t => t.files.map(f => ({ ...f, t: t.title }))).reduce((m, f) => { const k = f.url ? Parse.key(f.url) : f.id, o = m.get(k); if (o) o.t += `, ${f.t}`; else m.set(k, f); return m; }, new Map()).values()];
    return `<div class="head"><h1>${esc(c.name)}</h1><div class="row"><button class="b2" data-act="editCourse" data-id="${c.id}">עריכת הקורס</button><button class="b1" data-act="add" data-c="${c.id}">הוספת מטלה</button></div></div>
    ${weeks.length ? `<div class="row" style="gap:8px"><button class="pill ${view.w ? '' : 'on'}" data-act="week">כל השבועות</button>${weeks.map(w => `<button class="pill ${view.w === w ? 'on' : ''}" data-act="week" data-w="${w}">שבוע ${w}</button>`).join('')}</div>` : ''}
    <section class="pn"><h2>מטלות פתוחות</h2>${o.length ? rows(o) : '<p class="txt muted">אין מטלות פתוחות.</p>'}</section>
    ${fs.length ? `<section class="pn"><h2>קבצים</h2>${fs.map(f => fileRow(f, f.t)).join('')}</section>` : ''}${d.length ? `<section class="pn"><h2>הושלמו</h2>${rows(d)}</section>` : ''}`;
  },
  task() {
    const t = task(view.id); if (!t) { view = { p: 'tasks', f: 'all' }; return pages.tasks(); }
    const co = course(t.course); return `<button class="back" data-act="go" ${co ? `data-p="course" data-id="${co.id}"` : 'data-p="tasks"'}>${BACK}<span>${co ? `חזרה למטלות של ${esc(co.name)}` : 'חזרה לכל המטלות'}</span></button><div class="head"><h1>${esc(t.title)}</h1><div class="row" style="flex-wrap:nowrap"><button class="b2" data-act="edit" data-id="${t.id}">עריכה</button><button class="b1" data-act="toggle" data-id="${t.id}">${t.done ? 'החזרה לרשימה' : 'סימון כבוצעה'}</button></div></div>
    <div class="cols"><div class="stack"><section class="pn"><h2>הנחיות לביצוע</h2>${t.notes ? `<p class="txt">${esc(t.notes)}</p>` : `<p class="txt muted">אין הנחיות. אפשר להוסיף בעריכה.</p>`}</section>
    <section class="pn"><h2>שלבים</h2>${t.steps.map((s, i) => `<div class="st ${s.x ? 'x' : ''}"><button class="cb ${s.x ? 'on' : ''}" data-act="step" data-i="${i}" aria-label="${esc(s.s)}">${V}</button><span>${esc(s.s)}</span><button class="del" data-act="delStep" data-i="${i}" aria-label="מחיקת השלב ${esc(s.s)}">×</button></div>`).join('')}<form id="stepf" class="row" style="flex-wrap:nowrap"><input id="stepi" placeholder="שלב חדש" aria-label="שלב חדש" maxlength="200"><button class="b2">הוספה</button></form></section></div>
    <div class="stack"><section class="pn"><div class="due ${urgent(t) ? 'urg' : ''}" style="font-size:17px;font-weight:700;padding:0 6px">${dueText(t)}${t.date && !t.done ? `<div class="sub" style="font-weight:400;font-size:15px">${rel(t)}</div>` : ''}</div><p class="txt muted">${esc([course(t.course)?.name || 'בלי קורס', t.week && `שבוע ${t.week}`].filter(Boolean).join(', '))}<br>אחראי: ${esc(who(t.owner))}${Share.on() ? `<br>הגשה: ${t.mode === 'each' ? 'כל אחד לבד' : 'ביחד'}` : ''}<br>${t.uid ? 'נוספה מהמודל' : 'נוספה ידנית'}</p>${Share.on() && t.mode === 'each' ? `<div class="both"><span class="${t.done ? 'ok' : ''}">${esc(me())}: ${t.done ? 'סיימת' : 'עוד לא'}</span><span class="${t.pdone ? 'ok' : ''}">${esc(partner())}: ${t.pdone ? 'סיים' : 'עוד לא'}</span></div>` : ''}${t.uid?.startsWith('assign:') ? `<button class="b3" data-act="web" data-id="${t.uid.slice(7)}" style="align-self:flex-start">פתיחה במודל</button>` : ''}</section>
    <section class="pn" id="files"><h2>קבצים</h2>${t.files.map(f => fileRow(f, ({ week: 'מאותה שורה בטבלת הקורס', unit: 'מאותו פרק בקורס', name: 'נמצא לפי שם המטלה' })[f.from] || (f.url ? 'מדף המטלה' : ''), 1)).join('')}<button class="drop" data-act="pick">גוררים קובץ לכאן או בוחרים מהמחשב</button></section>
    <button class="b3 bad pl" data-act="${t.uid ? 'hide' : 'del'}" data-id="${t.id}" style="align-self:flex-start">${t.uid ? 'לא רלוונטי, הסתרת המטלה' : 'מחיקת המטלה'}</button></div></div>`;
  },
  cal() {
    const y = month.getFullYear(), m = month.getMonth(), s = new Date(y, m, 1); s.setDate(1 - s.getDay()); const n = Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7) * 7, now = iso(new Date());
    return `<div class="head"><h1>לוח תאריכים</h1><button class="b1" data-act="add">הוספת מטלה</button></div><section class="pn"><h2><span>${MONTHS[m]} ${y}</span><span class="row" style="gap:8px;font:14px Heebo"><button class="pill" data-act="month" data-n="-1">החודש הקודם</button><button class="pill on" data-act="month" data-n="0">היום</button><button class="pill" data-act="month" data-n="1">החודש הבא</button></span></h2>
    <div class="cal">${DAYS.map(d => `<span>יום ${d}</span>`).join('')}${[...Array(n)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = iso(d), l = S.tasks.filter(t => t.date && eff(t) === k).sort(byDue); return `<div class="d ${d.getMonth() === m ? '' : 'out'} ${k === now ? 'now' : ''}"><em>${d.getDate()}${d.getMonth() === m ? '' : '.' + (d.getMonth() + 1)}</em>${l.map(t => `<button class="ev ${isNew(t) ? 'new' : ''} ${t.done ? 'done' : ''}" data-act="open" data-id="${t.id}" title="${esc(t.title)}"><b class="${urgent(t) ? 'urg' : ''}">סיום${t.time === '00:00' ? ' חצות' : t.time ? ' ' + t.time : ''}</b><span>${esc(t.title)}</span><span class="muted">${esc(course(t.course)?.name || '')}</span></button>`).join('')}</div>`; }).join('')}</div></section>`;
  },
  settings() {
    const last = S.moodle.last ? new Date(S.moodle.last) : null, seg = (k, l) => `<button class="${S.set.theme === k ? 'on' : ''}" data-act="theme" data-t="${k}" aria-pressed="${S.set.theme === k}">${l}</button>`, sw = (k, l) => `<label class="sw">${l}<input type="checkbox" id="sw-${k}" data-set="${k}" ${S.set[k] ? 'checked' : ''}></label>`;
    return `<div class="head"><h1>הגדרות</h1></div><div class="cols" style="grid-template-columns:1fr 1fr"><div class="stack"><section class="pn"><h2>חיבור למודל</h2>${S.moodle.on ? `<p class="txt muted">${S.moodle.need ? 'החיבור פג, צריך להתחבר שוב.' : S.moodle.error ? esc(S.moodle.error) : `מחובר, ${count(S.moodle.courses.length, 'קורס אחד במעקב', 'קורסים במעקב')}.`} ${last ? `עודכן לאחרונה ${last.getDate()}.${last.getMonth() + 1}, בשעה ${p2(last.getHours())}:${p2(last.getMinutes())}.` : ''}</p><div class="row">${S.moodle.need ? '<button class="b1" data-act="mlogin">התחברות מחדש</button>' : `<button class="b2" data-act="sync">${syncing ? 'מסנכרן...' : 'סנכרון עכשיו'}</button><button class="b2" data-act="pickCourses">בחירת קורסים</button>`}<button class="b3 bad" data-act="unlink">ניתוק</button></div>${S.moodle.wait.length ? `<details class="wait"><summary>עוד לא נפתחו (${S.moodle.wait.length})</summary>${S.moodle.wait.map(w => `<div class="st"><span>${esc(w.title)}<div class="sub">${esc(w.course)}, ${w.open ? `נפתחת ביום ${short(w.open)}` : 'עוד אין תאריך'}</div></span></div>`).join('')}<p class="txt muted">הן ייכנסו לרשימה לבד כשייפתחו.</p></details>` : ''}` : `<button class="b1" data-act="mlogin" style="align-self:flex-start">התחברות למודל</button><p class="txt muted">נפתח דף הכניסה הרגיל של HIT. הסיסמה לא נשמרת באפליקציה.</p>`}</section>
    ${sharePanel()}
    <section class="pn"><h2>שמות</h2><form id="namef" class="stack" style="gap:10px"><label>השם שלך<input id="n-me" value="${esc(S.me)}" placeholder="אני" maxlength="30"></label><label ${Share.on() && S.share.joined ? 'hidden' : ''}>השם של השותף<input id="n-partner" value="${esc(S.partner)}" placeholder="השותף" maxlength="30"></label><button class="b2">שמירת השמות</button></form></section></div>
    <div class="stack"><section class="pn"><h2>התראות במחשב</h2>${sw('newTask', 'מטלה חדשה')}${sw('before', 'תזכורת יום לפני הסיום')}${Share.on() ? sw('pdone', 'השותף סיים מטלה') : ''}<p class="txt muted">ההתראות מגיעות כשהאפליקציה פתוחה.</p></section><section class="pn"><h2>מראה</h2><div class="seg">${seg('light', 'בהיר')}${seg('dark', 'כהה')}${seg('system', 'לפי המחשב')}</div>${sw('live', 'אנימציית מברשות ברקע')}${sw('brush', 'עכבר עם שובל צבע')}</section>
    <section class="pn"><h2>קורסים</h2>${S.courses.map(c => `<div class="st"><span>${esc(c.name)}</span><button class="b3" data-act="editCourse" data-id="${c.id}">עריכה</button></div>`).join('')}<button class="b2" data-act="editCourse">הוספת קורס</button></section></div></div>`;
  }
};
const ago = n => { const m = Math.round((Date.now() - n) / 6e4); return m < 1 ? 'לפני רגע' : m === 1 ? 'לפני דקה' : m < 60 ? `לפני ${m} דקות` : `ב‑${p2(new Date(n).getHours())}:${p2(new Date(n).getMinutes())}`; };
function sharePanel() {
  const h = S.share; if (!Share.on()) return `<section class="pn"><h2>שיתוף עם שותף</h2><p class="txt muted">שניכם רואים את אותה רשימה, וכל שינוי מתעדכן אצל שניכם.</p><button class="b1" data-act="invite" style="align-self:flex-start">הזמנת שותף</button><form id="joinf" class="stack" style="gap:8px"><label>קיבלת קוד מהשותף?<input id="j-code" dir="ltr" placeholder="E59-..." autocomplete="off"></label><button class="b2">הצטרפות</button></form><p class="err" id="j-err" aria-live="polite"></p></section>`;
  const st = h.error ? esc(h.error) : h.joined ? `הרשימה משותפת עם ${esc(partner())}. ${h.last ? `עודכנה ${ago(h.last)}.` : ''}` : 'מחכה שהשותף יצטרף עם הקוד.';
  return `<section class="pn"><h2>שיתוף עם שותף</h2><p class="txt muted" id="sh-st">${st}</p>${h.role === 'a' && (!h.joined || h.show) ? `<label>קוד ההזמנה<input id="sh-code" dir="ltr" readonly value="${Share.code('b')}"></label><button class="b1" data-act="copyCode" style="align-self:flex-start">העתקת הקוד</button><p class="txt muted">שולחים רק לשותף. הקוד עובד פעם אחת, ומי שמחזיק בו רואה את הרשימה.</p>` : ''}${h.phone ? `<label>קוד לטלפון שלך<input dir="ltr" readonly value="${Share.code(h.role)}"></label><button class="b1" data-act="copyPhone" style="align-self:flex-start">העתקת הקוד לטלפון</button><p class="txt muted">מדביקים אותו ב‑Eleven59 שעל מסך הבית. הקוד עובד פעם אחת, ולא שולחים אותו לאף אחד אחר.</p>` : ''}<div class="row">${h.joined && !h.phone && !h.show ? '<button class="b2" data-act="addPhone">חיבור הטלפון שלי</button>' : ''}${h.role === 'a' && h.joined && !h.show && !h.phone ? `<button class="b2" data-act="reopen">קוד חדש ל${esc(partner())}</button>` : ''}<button class="b3 bad" data-act="leave">הפסקת השיתוף</button></div></section>`;
}
const fileRow = (f, sub, del) => `<div class="fl"><b>${esc((/\/mod\/(folder|url|page)\//.test(f.url || '') ? 'קישור' : /\.([a-z0-9]{1,4})$/i.exec(f.local || f.name)?.[1] || 'קובץ').toUpperCase())}</b><button data-act="file" data-id="${esc(f.id)}" title="${esc(f.name)}"><bdi>${esc(f.name)}</bdi>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</button>${del ? `<button class="del" data-act="delFile" data-id="${esc(f.id)}" aria-label="הסרת ${esc(f.name)}">×</button>` : ''}</div>`;

function render(top) {
  const b = (p, l, x = '', on = view.p === p) => `<button data-act="go" data-p="${p}" ${x} class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${l}</button>`, last = S.moodle.last;
  const html = pages[view.p](); $('#main').innerHTML = `<div class="wrap">${html}</div>`;
  $('#nav').innerHTML = `<img src="assets/logo.svg" alt="Eleven59">${b('tasks', 'המטלות שלנו')}${b('cal', 'לוח תאריכים')}<small>הקורסים</small>${S.courses.map(c => b('course', `<span style="overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span>`, `data-id="${c.id}"`, (view.p === 'course' && view.id === c.id) || (view.p === 'task' && task(view.id)?.course === c.id))).join('')}<button data-act="editCourse" style="color:#A9CBD0">הוספת קורס</button><span class="gap"></span>${S.moodle.on ? `<small>${syncing ? 'מסנכרן מהמודל...' : last ? `עודכן מהמודל ${iso(new Date(last)) === iso(new Date()) ? 'היום' : short(iso(new Date(last)))}, ${p2(new Date(last).getHours())}:${p2(new Date(last).getMinutes())}` : ''}</small>` : ''}${Share.on() ? `<small>${S.share.error ? 'השיתוף לא מעודכן' : S.share.joined ? `משותף עם ${esc(partner())}` : 'מחכה לשותף'}</small>` : ''}${b('settings', 'הגדרות וחיבורים')}`;
  if (top) $('#main').scrollTop = 0; fit();
}
function fit() { for (const n of document.querySelectorAll('.nm')) { n.className = 'nm'; if (n.scrollWidth > n.clientWidth + 1) { n.classList.add('sm'); if (n.scrollWidth > n.clientWidth + 1) n.classList.add('wr'); } } }
function toast(msg, act, label = 'ביטול') { const t = $('#toast'); undo = act || null; t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button data-act="undo">${label}</button>` : ''}`; t.hidden = false; clearTimeout(tT); tT = setTimeout(() => { t.hidden = true; undo = null; }, act ? 6000 : 4000); }

const PAL = [['#8FE3D3', '#1C8F88', '#4766E0', '#8CCBF5'], ['#0F6580', '#2FA7A0', '#8FE3D3'], ['#8CCBF5', '#5B7FE0', '#2C55B0', '#8FE3D3']]; let pn = 0;
function paint(el) {
  return new Promise(res => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return res();
    const c = document.createElement('canvas'); el.append(c); el.classList.remove('new'); const W = el.clientWidth, H = el.clientHeight, d = devicePixelRatio || 1; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.scale(d, d);
    const P = PAL[pn++ % PAL.length].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), N = Math.round(H), B = []; for (let i = 0; i < N; i++) { const u = i / (N - 1), k = Math.min(Math.floor(u * (P.length - 1)), P.length - 2), f = u * (P.length - 1) - k, s = (Math.random() - .5) * 34; B.push({ y: -1 + u * (H + 2), c: P[k].map((v, j) => Math.round(Math.max(0, Math.min(255, v * (1 - f) + P[k + 1][j] * f + s)))), d: Math.random() * .16 + Math.abs(u - .5) * .12, e: Math.random() * .22, w: 1.4 + Math.random() * 1.7, a: Math.random() * 6 }); }
    const ez = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 2.4), t0 = performance.now(), inn = el.querySelector('.ti');
    const step = () => { const q = (performance.now() - t0) / 1000, h = q / .45, l = (q - .52) / .4; g.clearRect(0, 0, W, H); for (const b of B) { const x1 = W * (1 - 1.12 * ez(h - b.d)), x0 = W * (1.02 - 1.2 * ez(l - b.e)); if (x0 <= x1) continue; g.strokeStyle = `rgb(${b.c})`; g.lineWidth = b.w; g.beginPath(); g.moveTo(x0, b.y); for (let x = x0 - 14; x > x1; x -= 14) g.lineTo(x, b.y + Math.sin(x / 90 + b.a * .2) * 2); g.lineTo(x1, b.y); g.stroke(); } if (h > 1.15) inn.style.visibility = 'hidden'; if (l < 1.25) requestAnimationFrame(step); else res(); }; step();
  });
}
async function toggle(id, el) {
  const t = task(id); if (!t || t.busy) return; const was = t.unseen;
  if (t.done) { t.done = 0; save(); render(); return toast(`״${t.title}״ חזרה לרשימה`); }
  if (el) { el.dataset.busy = 1; el.querySelector('.cb').classList.add('on'); el.style.height = el.offsetHeight + 'px'; }
  t.done = Date.now(); t.unseen = false; save();
  if (el) { await paint(el); el.style.height = '0'; el.style.marginBottom = '-8px'; await new Promise(r => setTimeout(r, 260)); }
  if (!document.querySelector('.t[data-busy] canvas') || !el) render(); else { el.remove(); if (!document.querySelector('.t[data-busy]')) render(); }
  if (t.done) Art.swap();
  toast(`״${t.title}״ עברה להושלמו`, () => { t.done = 0; t.unseen = was; save(); render(); });
}

const dlg = $('#dlg');
function taskForm(t, preset = {}) {
  const x = t || { title: '', course: preset.c || (view.p === 'course' ? view.id : ''), week: '', date: '', time: '', owner: '', notes: '' }, was = { ...x }, own = (v, l) => `<option value="${v}" ${x.owner === v ? 'selected' : ''}>${esc(l)}</option>`;
  dlg.innerHTML = `<form id="taskf" novalidate><h1>${t ? 'עריכת מטלה' : 'מטלה חדשה'}</h1><label>שם המטלה<input id="f-title" value="${esc(x.title)}" placeholder="מה צריך לעשות?" maxlength="200"></label><p class="err" id="f-err" aria-live="polite"></p>
  <div class="two"><label>קורס<select id="f-course"><option value="">בלי קורס</option>${S.courses.map(c => `<option value="${c.id}" ${x.course === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="+">קורס חדש...</option></select></label><label>שבוע<input id="f-week" type="number" min="1" max="60" value="${esc(x.week)}" placeholder="לא חובה"></label></div><label id="nc" hidden>שם הקורס החדש<input id="f-newc" maxlength="60"></label>
  <div class="two"><label>תאריך סיום<input id="f-date" type="date" value="${esc(x.date)}"></label><label>שעת סיום<input id="f-time" type="time" value="${esc(x.time)}"></label></div>
  <label>מי אחראי?<select id="f-owner">${own('', 'טרם נקבע')}${own('me', me())}${own('partner', partner())}${own('both', 'שנינו')}</select></label>${Share.on() ? `<label>איך מגישים?<select id="f-mode"><option value="together">ביחד, הגשה אחת לשנינו</option><option value="each" ${x.mode === 'each' ? 'selected' : ''}>כל אחד לבד</option></select></label>` : ''}<label>הנחיות<textarea id="f-notes" placeholder="לא חובה">${esc(x.notes)}</textarea></label><div class="row"><button class="b1">${t ? 'שמירת השינויים' : 'הוספת המטלה'}</button><button type="button" class="b2" data-act="close">ביטול</button></div></form>`;
  dlg.showModal(); $('#f-title').focus();
  $('#f-course').onchange = e => { $('#nc').hidden = e.target.value !== '+'; if (e.target.value === '+') $('#f-newc').focus(); };
  $('#taskf').oninput = () => { $('#f-err').textContent = ''; };
  $('#taskf').onsubmit = e => {
    e.preventDefault(); const v = i => $('#f-' + i).value.trim(), bad = (m, i) => { $('#f-err').textContent = m; $('#f-' + i).focus(); };
    if (!v('title')) return bad('צריך לתת שם למטלה.', 'title'); let c = v('course'); if (c === '+') { if (!v('newc')) return bad('צריך לתת שם לקורס החדש.', 'newc'); c = addCourse(v('newc')); } if (v('time') && !v('date')) return bad('כדי לקבוע שעה צריך לבחור גם תאריך.', 'date');
    const o = { title: v('title'), course: c, week: +v('week') || '', date: v('date'), time: v('time'), owner: v('owner'), notes: v('notes') };
    if (Share.on()) o.mode = v('mode'); if (t) { for (const k in o) if (o[k] === (was[k] ?? (k === 'mode' ? 'together' : ''))) delete o[k]; if (o.mode === 'each') t.pdone = t.done; if (o.mode === 'together') { t.done ||= t.pdone || 0; t.pdone = 0; } if (t.uid) t.edited = [...new Set([...(t.edited || []), ...['title', 'course', 'date', 'time', 'notes'].filter(k => k in o)])]; Object.assign(t, o); } else S.tasks.push({ id: uid(), steps: [], files: [], done: 0, unseen: false, ...o });
    dlg.close(); save(); render(); toast(t ? 'השינויים נשמרו' : 'המטלה נוספה');
  };
}
function addCourse(name) { const f = S.courses.find(c => c.name === name); if (f) return f.id; const c = { id: uid(), name }; S.courses.push(c); return c.id; }
function courseForm(c) {
  dlg.innerHTML = `<form id="cf" novalidate><h1>${c ? 'עריכת קורס' : 'קורס חדש'}</h1><label>שם הקורס<input id="c-name" value="${esc(c?.name)}" maxlength="60"></label><p class="err" id="c-err" aria-live="polite"></p><div class="row"><button class="b1">${c ? 'שמירה' : 'הוספת הקורס'}</button><button type="button" class="b2" data-act="close">ביטול</button>${c ? `<button type="button" class="b3 bad" id="c-del">מחיקת הקורס</button>` : ''}</div>${c ? '<p class="muted" style="margin:0">מחיקת קורס לא מוחקת את המטלות שלו. הן יעברו ל״בלי קורס״.</p>' : ''}</form>`; dlg.showModal(); $('#c-name').focus();
  $('#cf').onsubmit = e => { e.preventDefault(); const n = $('#c-name').value.trim(); if (!n) return $('#c-err').textContent = 'צריך לתת שם לקורס.'; if (S.courses.some(o => o.name === n && o !== c)) return $('#c-err').textContent = 'כבר יש קורס בשם הזה.'; if (c) c.name = n; else view = { p: 'course', id: addCourse(n) }; dlg.close(); save(); render(); };
  if (c) $('#c-del').onclick = () => { S.courses = S.courses.filter(o => o !== c); if (c.mid) S.moodle.courses = S.moodle.courses.filter(m => m.id !== c.mid); const ids = S.tasks.filter(t => t.course === c.id); ids.forEach(t => t.course = ''); if (view.p === 'course') view = { p: 'tasks', f: 'all' }; dlg.close(); save(); render(); toast(`הקורס ״${c.name}״ נמחק`, () => { S.courses.push(c); ids.forEach(t => t.course = c.id); save(); render(); }); };
}

const DEMO = ['פיתוח אתרים', 'חוויית משתמש', 'פרויקט גמר'];
// The sidebar shows the followed courses. Example data and courses that are no longer followed and hold nothing are dropped.
function tidy() {
  if (!S.moodle.on || !S.moodle.courses.length) return; S.tasks = S.tasks.filter(t => !t.demo); for (const c of S.moodle.courses) if (c.name) follow(c); if (Share.on()) return; const ids = new Set(S.moodle.courses.map(c => c.id));
  S.courses = S.courses.filter(c => S.tasks.some(t => t.course === c.id) || (c.mid ? ids.has(c.mid) : !DEMO.includes(c.name)));
}
function follow(c) { let co = S.courses.find(o => o.mid === c.id) || S.courses.find(o => !o.mid && o.name === c.name); if (!co) { co = { id: uid(), name: c.name }; S.courses.push(co); } co.mid = c.id; return co; }
async function connect() {
  const ok = await window.api.mLogin(); if (ok === null) return; if (!ok) return toast('ההתחברות לא הושלמה.'); S.moodle.on = true; S.moodle.need = false; S.moodle.error = ''; save(); render(); if (S.moodle.courses.length) sync(true); else pickCourses();
}
async function pickCourses() {
  toast('קורא את הקורסים שלך...'); const r = await window.api.mCourses().catch(() => ({ error: 1 })); $('#toast').hidden = true; if (r.login) { S.moodle.need = true; save(); render(); return; }
  const list = r.list?.length ? r.list : r.html ? Parse.courses(r.html) : []; for (const c of S.moodle.courses) if (!list.some(x => x.id === c.id)) list.push(c); const first = !S.moodle.courses.length;
  dlg.innerHTML = `<form id="pf" novalidate><h1>אילו קורסים לעקוב?</h1>${list.length ? `<div class="picks">${list.map(c => `<label class="sw">${esc(c.name)}<input type="checkbox" name="c" value="${esc(c.id)}" ${first || S.moodle.courses.some(x => x.id === c.id) ? 'checked' : ''}></label>`).join('')}</div>` : '<p class="muted" style="margin:0">לא הצלחתי למצוא את רשימת הקורסים. אפשר להוסיף קורס לפי הכתובת שלו.</p>'}<label>קורס שלא מופיע כאן<input id="p-url" dir="ltr" placeholder="https://md.hit.ac.il/course/view.php?id=..." autocomplete="off"></label><p class="err" id="p-err" aria-live="polite"></p><div class="row"><button class="b1">שמירה וסנכרון</button><button type="button" class="b2" data-act="close">ביטול</button></div></form>`; dlg.showModal();
  $('#pf').onsubmit = e => { e.preventDefault(); const on = new Set([...document.querySelectorAll('#pf [name=c]:checked')].map(x => x.value)), pick = list.filter(c => on.has(c.id)), u = $('#p-url').value.trim(); if (u) { const id = /course\/view\.php\?(?:.*&)?id=(\d+)/.exec(u)?.[1]; if (!id) return $('#p-err').textContent = 'זו לא כתובת של קורס. היא צריכה לכלול course/view.php?id='; if (!pick.some(c => c.id === id)) pick.push({ id, name: '' }); } if (!pick.length) return $('#p-err').textContent = 'צריך לבחור לפחות קורס אחד.'; S.moodle.courses = pick; tidy(); dlg.close(); save(); view = { p: 'tasks', f: 'all' }; render(true); sync(true); };
}
const openNow = (o, now = new Date()) => !o || new Date(`${o.date}T${o.time || '00:00'}:00`) <= now;
// Only assignments that are open, not handed in and not over get in. The rest wait in settings.
async function sync(loud) {
  if (syncing || !S.moodle.on || !S.moodle.courses.length) return; syncing = true; if (!dlg.open && !typing()) render(); const M = S.moodle, fresh = [], wait = []; let changed = 0, sent = 0, bad = '', login = false;
  try {
    for (const c of M.courses) {
      const p = await window.api.mPage('assigns', c.id); if (p.login) { login = true; break; } if (!p.html) { bad = p.error === 'net' ? 'לא הצלחתי להגיע למודל. בודקים את האינטרנט ומנסים שוב.' : `לא הצלחתי לקרוא את המטלות של ${c.name || 'אחד הקורסים'}.`; if (p.error === 'net') break; continue; }
      if (!c.name) c.name = new DOMParser().parseFromString(p.html, 'text/html').querySelector('h1')?.textContent.trim() || `קורס ${c.id}`; const co = follow(c); let cp, rs; const more = async a => { cp ??= await window.api.mPage('course', c.id); if (!rs) { let q = await window.api.mPage('resources', c.id); if (!q.html) q = await window.api.mPage('files', c.id); rs = q.html ? Parse.resources(q.html) : []; } return Parse.related(a, cp.html, rs); }, mix = (t, l) => { for (const f of l) if (!t.files.some(y => y.url && Parse.key(y.url) === Parse.key(f.url)) && !(t.gone || []).some(g => Parse.key(g) === Parse.key(f.url))) t.files.push({ ...f, id: uid() }); };
      for (const a of Parse.assigns(p.html)) {
        const u = 'assign:' + a.id; if (S.hidden.includes(u)) continue; const t = S.tasks.find(t => t.uid === u), over = late(a);
        if (t) {
          const ed = t.edited || []; for (const k of ['title', 'date', 'time']) if (!ed.includes(k) && t[k] !== a[k]) { t[k] = a[k]; changed++; } if (a.sent && !t.sent && !t.done) { t.done = Date.now(); t.unseen = false; sent++; } t.sent = a.sent;
          if (!t.done && (t.fv !== 2 || Date.now() - (t.read || 0) > 432e5)) { const q = await window.api.mPage('assign', a.id); if (q.html) { const x = Parse.assign(q.html); if (!ed.includes('notes')) t.notes = x.notes; mix(t, [...x.files, ...await more(a)]); t.read = Date.now(); t.fv = 2; } } continue;
        }
        if (a.sent || over) continue; const q = await window.api.mPage('assign', a.id); if (q.login) { login = true; break; } if (!q.html) { bad = `לא הצלחתי לקרוא את ״${a.title}״.`; continue; } const x = Parse.assign(q.html);
        if (!a.date || !openNow(x.open)) { wait.push({ title: a.title, course: c.name, open: openNow(x.open) ? '' : x.open.date }); continue; }
        const files = [...x.files, ...await more(a)];
        const n = { id: uid(), uid: u, title: a.title, notes: x.notes, date: a.date, time: a.time, course: co.id, week: a.week, owner: '', steps: [], files: [], done: 0, unseen: true, sent: false, read: Date.now(), fv: 2 }; mix(n, files); S.tasks.push(n); fresh.push(n);
      } if (login) break;
    }
  } catch (e) { console.error(e); bad = 'הסנכרון נכשל. נסו שוב.'; }
  syncing = false; if (S.moodle !== M) return; const was = M.need; M.need = login; M.error = login ? '' : bad; if (!login && !bad) { M.last = Date.now(); M.wait = wait; window.api.mKeep(); }
  if (login && !was && !loud) window.api.notify({ title: 'החיבור למודל פג', body: 'פותחים את Eleven59 ומתחברים מחדש, כדי שמטלות חדשות ימשיכו להיכנס.' });
  if (fresh.length && S.set.newTask) window.api.notify(fresh.length === 1 ? { title: `מטלה חדשה ב${course(fresh[0].course)?.name}`, body: `${fresh[0].title}. ${dueText(fresh[0])}` } : { title: `${fresh.length} מטלות חדשות מהמודל`, body: fresh.slice(0, 3).map(t => t.title).join(', ') });
  save(); if (!typing() && !dlg.open) render(); if (fresh.length) remind(); if (loud || sent) toast(login ? 'החיבור למודל פג' : bad ? bad : fresh.length ? `${count(fresh.length, 'נוספה מטלה אחת', 'מטלות נוספו')} מהמודל` : sent ? `${count(sent, 'מטלה אחת שהוגשה עברה', 'מטלות שהוגשו עברו')} להושלמו` : changed ? 'המטלות עודכנו' : 'אין מטלות חדשות');
}
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';
function remind() { if (!S.set.before) return; const now = Date.now(); for (const t of S.tasks) { if (t.done || !t.date) continue; const at = new Date(`${t.date}T${t.time || '23:59'}:00`).getTime(), k = `${t.id}|${t.date}|${t.time}`; if (at > now && at - now <= 864e5 && !S.sent[k]) { S.sent[k] = 1; window.api.notify({ title: 'פחות מ‑24 שעות לסיום', body: `${t.title}. ${dueText(t)}` }); save(); } } }
function demo() {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, A = addCourse('פיתוח אתרים'), B = addCourse('חוויית משתמש'), C = addCourse('פרויקט גמר'), T = (title, c, n, time, owner, week, x = {}) => S.tasks.push({ id: uid(), title, course: c, date: day(n), time, owner, week, notes: '', steps: [], files: [], done: 0, unseen: false, demo: 1, ...x });
  T('תרגיל 8: טופס הרשמה', A, 2, '23:59', 'me', 9, { notes: 'לבנות טופס עם שלושה שדות, לבדוק שהקלט תקין ולהציג הודעת שגיאה ברורה ליד כל שדה.', steps: [{ s: 'לקרוא את ההנחיות', x: 1 }, { s: 'לבנות את מבנה הטופס' }, { s: 'להוסיף בדיקת קלט' }, { s: 'להגיש במודל' }] }); T('קריאה לשיעור הבא', A, 7, '10:00', 'both', 10, { unseen: true }); T('תרגיל 9: עבודה עם שרת', A, 9, '23:59', '', 10, { unseen: true }); T('סיכום ראיונות משתמשים והצגת המסקנות בכיתה', B, 5, '23:59', 'partner', 9); T('לקבוע פגישה עם המנחה', C, 1, '18:00', 'me', ''); T('תרגיל 7: עיצוב טבלה', A, -7, '23:59', 'me', 8, { done: Date.now() - 6e8 }); T('ניתוח מתחרים', B, -5, '23:59', 'both', 8, { done: Date.now() - 5e8 }); T('הגשת הצעת פרויקט', C, -4, '12:00', 'both', '', { done: Date.now() - 4e8 }); T('תרגיל 6: רשימות', A, -14, '23:59', 'partner', 7, { done: Date.now() - 12e8 }); T('שאלון משתמשים', B, -12, '20:00', 'me', 7, { done: Date.now() - 11e8 }); save(); render(); toast('הדוגמה נטענה', () => { S.tasks = S.tasks.filter(t => !t.demo); S.courses = S.courses.filter(c => ![A, B, C].includes(c.id)); save(); render(); });
}
const remove = (t, hide) => { const i = S.tasks.indexOf(t); S.tasks.splice(i, 1); if (hide) S.hidden.push(t.uid); view = { p: 'tasks', f: 'all' }; save(); render(true); toast(hide ? `״${t.title}״ הוסתרה` : `״${t.title}״ נמחקה`, () => { S.tasks.splice(i, 0, t); S.hidden = S.hidden.filter(u => u !== t.uid); save(); render(); }); };
const attach = l => { const t = task(view.id); if (!t || !l.length) return; t.files.push(...l); save(); render(); toast(count(l.length, 'הקובץ נוסף', 'קבצים נוספו')); };

const acts = {
  go: d => { view = d.p === 'course' ? { p: 'course', id: d.id } : { p: d.p, f: 'all' }; render(true); }, filter: d => { view.f = d.f; render(true); }, week: d => { view.w = +d.w || 0; render(); }, month: d => { month = +d.n ? new Date(month.getFullYear(), month.getMonth() + +d.n, 1) : new Date(); render(); },
  open: d => { const t = task(d.id); if (!t) return; if (t.unseen) { t.unseen = false; save(); } view = { p: 'task', id: d.id }; render(true); }, check: (d, e) => toggle(d.id, e.closest('.t')), toggle: d => { const t = task(d.id), on = !t.done; if (on) view = { p: 'tasks', f: 'all' }; toggle(d.id); if (on) $('#main').scrollTop = 0; },
  add: d => taskForm(null, d), edit: d => taskForm(task(d.id)), editCourse: d => courseForm(course(d.id)), close: () => dlg.close(), undo: () => { const u = undo; $('#toast').hidden = true; undo = null; u?.(); }, demo, del: d => remove(task(d.id)), hide: d => remove(task(d.id), true),
  step: d => { const s = task(view.id).steps[d.i]; s.x = s.x ? 0 : 1; save(); render(); }, delStep: d => { const t = task(view.id), [s] = t.steps.splice(d.i, 1); save(); render(); toast('השלב נמחק', () => { t.steps.splice(d.i, 0, s); save(); render(); }); },
  pick: async () => attach(await window.api.pick()), file: async d => { const f = S.tasks.flatMap(t => t.files).find(f => f.id === d.id); if (f?.url && /\/mod\/(folder|url|page)\//.test(f.url)) return window.api.mSee(f.url); if (f?.url && !f.local) { toast('מוריד מהמודל...'); const g = await window.api.mGrab(f.url).catch(() => ({ error: 1 })); if (g.login) { if (!S.moodle.on) return toast('זה קובץ מהמודל. כדי לפתוח אותו צריך להתחבר למודל בהגדרות.'); S.moodle.need = true; save(); render(); return toast('החיבור למודל פג. מתחברים מחדש ומנסים שוב.'); } if (g.web) { $('#toast').hidden = true; return window.api.mSee(f.url); } if (!g.id) return toast('ההורדה לא הצליחה. נסו שוב.'); f.local = g.id; save(); $('#toast').hidden = true; } if (f && !f.url && Share.on() && !await Share.fetchFile(f)) return; if (await window.api.open(f?.local || d.id)) toast('לא הצלחתי לפתוח את הקובץ.'); }, delFile: d => { const t = task(view.id), i = t.files.findIndex(f => f.id === d.id), [f] = t.files.splice(i, 1); if (f.url) t.gone = [...(t.gone || []), f.url]; save(); render(); toast(`״${f.name}״ הוסר`, () => { t.gone = (t.gone || []).filter(x => x !== f.url); t.files.splice(i, 0, f); save(); render(); }); },
  theme: d => { S.set.theme = d.t; window.api.theme(d.t); save(); render(); }, sync: () => sync(true), unlink: async () => { await window.api.mOut(); S.moodle = blank().moodle; save(); render(); toast('המודל נותק. המטלות שכבר נכנסו נשארו.'); }, mlogin: connect, pickCourses,
  invite: async (d, b) => { b.disabled = true; b.textContent = 'יוצר רשימה משותפת...'; const e = await Share.invite(); if (e) { render(); $('#j-err').textContent = e; } else render(); },
  copyCode: async () => { await window.api.copy(Share.code('b')); toast('הקוד הועתק. אפשר להדביק אותו בהודעה לשותף.'); }, reopen: async () => { const e = await Share.reopen(); if (e) return toast(e); S.share.show = true; render(); },
  addPhone: async (d, b) => { b.disabled = true; const e = await Share.reopen(); if (e) { b.disabled = false; return toast(e); } S.share.phone = true; render(); }, copyPhone: async () => { await window.api.copy(Share.code(S.share.role)); toast('הקוד הועתק. עכשיו מדביקים אותו בטלפון.'); },
  leave: () => { const h = S.share; Share.leave(); render(); toast('השיתוף הופסק. המטלות נשארו גם אצלך וגם אצל השותף.', () => { S.share = h; save(); render(); }); }, web: d => window.api.mWeb('assign', d.id)
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.closest('[data-busy]')) return; e.stopPropagation(); acts[b.dataset.act]?.(b.dataset, b); });
document.addEventListener('change', e => { const k = e.target.dataset?.set; if (k) { S.set[k] = e.target.checked; save(); if (k === 'live') Art.live(S.set.live); if (k === 'brush') Brush.set(S.set.brush); } });
document.addEventListener('submit', async e => {
  if (e.target.id === 'stepf') { e.preventDefault(); const v = $('#stepi').value.trim(); if (!v) return; task(view.id).steps.push({ i: uid(), s: v, x: 0 }); save(); render(); $('#stepi').focus(); }
  if (e.target.id === 'joinf') { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; $('#j-err').textContent = 'מצטרף...'; const er = await Share.join($('#j-code').value); if (er) { b.disabled = false; $('#j-err').textContent = er; return; } document.activeElement?.blur(); view = { p: 'tasks', f: 'all' }; render(true); toast(`הצטרפת. הרשימה משותפת עכשיו עם ${partner()}.`); }
  if (e.target.id === 'namef') { e.preventDefault(); S.me = $('#n-me').value.trim(); S.partner = $('#n-partner').value.trim(); save(); render(); toast('השמות נשמרו'); }
});
for (const n of ['dragover', 'dragleave', 'drop']) document.addEventListener(n, async e => { e.preventDefault(); const z = $('#files .drop'); z?.classList.toggle('over', n === 'dragover'); if (n === 'drop' && z && e.dataTransfer.files.length) attach(await window.api.drop([...e.dataTransfer.files])); });
addEventListener('resize', fit);
(async () => { const s = await window.api.load(); if (s) { const b = blank(); S = { ...b, ...s, moodle: s.moodle?.courses ? { ...b.moodle, ...s.moodle } : b.moodle, set: { ...b.set, ...s.set } }; } tidy(); await window.api.theme(S.set.theme); render(true); Brush.start(S.set.brush); Art.start(await window.api.paint(), S.set.live); await document.fonts.ready; fit(); if (S.share) { S.share.phone = S.share.show = false; } remind(); if (Share.on()) await Share.tick(true); sync(); setInterval(() => { remind(); if (Date.now() - S.moodle.last > 36e5) sync(); }, 6e4 * 5); })();
