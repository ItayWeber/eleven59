'use strict';
// The phone screens. The list, the merging and the forms are the same code as on the computer.
let day = iso(new Date());
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), PLUS = '<button class="plus" data-act="add" aria-label="הוספת מטלה">+</button>';
const when = t => t.done ? `<b>הושלם</b><span>${short(iso(new Date(t.done)))}</span>` : t.date ? `<b>${short(eff(t))}</b><span>${t.time === '00:00' ? 'עד חצות' : t.time ? `עד ${t.time}` : rel(t)}</span>` : '<span>בלי תאריך</span>';
row = function (t, showCourse) {
  const sub = [theirs(t) && `${partner()} סיים`, showCourse && course(t.course)?.name, owns(t), t.files.length && count(t.files.length, 'קובץ אחד', 'קבצים')].filter(Boolean).join(', ');
  return `<div class="t ${isNew(t) ? 'new' : ''}" data-id="${t.id}"><div class="ti" data-act="open" data-id="${t.id}"><button class="cbx" data-act="check" data-id="${t.id}" aria-label="${t.done ? 'החזרה לרשימה' : 'סימון כבוצעה'}: ${esc(t.title)}"><span class="cb ${t.done ? 'on' : ''}">${V}</span></button><button class="tx" data-act="open" data-id="${t.id}"><span class="pt">${esc(t.title)}</span><span class="sub">${esc(sub)}</span></button>${isNew(t) ? '<span class="tag nw">חדש</span>' : ''}<div class="wh ${urgent(t) ? 'urg' : ''}">${when(t)}</div><span class="go">${GO}</span></div></div>`;
};
rows = l => l.map(t => row(t)).join('');
const deskTasks = pages.tasks, deskCourse = pages.course;
Object.assign(pages, {
  tasks() { return Share.on() ? deskTasks().replace(/<button class="b1" data-act="add">הוספת מטלה<\/button><\/div>/, PLUS + '</div>').replace(/<h2>([^<]*)<\/h2>(?=<div class="t )/g, (m, n) => { const c = S.courses.find(c => esc(c.name) === n); return c ? `<h2><button data-act="go" data-p="course" data-id="${c.id}">${n} ${GO}</button></h2>` : m; }) : pages.welcome(); },
  course() { const h = deskCourse(); return `<button class="back" data-act="go" data-p="tasks">${BACK}<span>לכל המטלות</span></button>${h.replace(/<div class="row"><button class="b2" data-act="editCourse"[\s\S]*?<\/div><\/div>/, m => PLUS.replace('data-act="add"', `data-act="add" data-c="${view.id}"`) + '</div>')}`; },
  cal() {
    const y = month.getFullYear(), m = month.getMonth(), s = new Date(y, m, 1); s.setDate(1 - s.getDay()); const n = Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7) * 7, now = iso(new Date()), at = k => S.tasks.filter(t => t.date && eff(t) === k).sort(byDue), l = at(day);
    return `<div class="head"><h1>לוח תאריכים</h1>${PLUS}</div><section class="pn"><div class="mh"><button class="b2" data-act="month" data-n="-1">הקודם</button><h2>${MONTHS[m]} ${y}</h2><button class="b2" data-act="month" data-n="1">הבא</button></div><div class="pc">${DAYS.map(d => `<span>${d}</span>`).join('')}${[...Array(n)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = iso(d), x = at(k), o = x.filter(t => !t.done); return `<button class="pd ${d.getMonth() === m ? '' : 'out'} ${k === now ? 'now' : ''} ${k === day ? 'sel' : ''}" data-act="day" data-d="${k}" aria-label="${short(k)}${o.length ? `, ${count(o.length, 'מטלה אחת', 'מטלות')}` : ''}">${d.getDate()}<i class="${o.length ? o.some(urgent) ? 'u' : 'y' : x.length ? 'z' : ''}"></i></button>`; }).join('')}</div></section>
    <section class="pn"><h2>סיום מטלות ביום ${short(day)}</h2>${l.map(t => row(t, true)).join('') || '<p class="txt muted">אין מטלות שמסתיימות ביום הזה.</p>'}</section>`;
  },
  settings() {
    if (!Share.on()) return pages.welcome(); const h = S.share, seg = (k, l) => `<button class="${S.set.theme === k ? 'on' : ''}" data-act="theme" data-t="${k}" aria-pressed="${S.set.theme === k}">${l}</button>`;
    return `<div class="head"><h1>הגדרות</h1></div><section class="pn"><h2>שיתוף</h2><p class="txt muted" id="sh-st">${h.error ? esc(h.error) : `הרשימה משותפת עם ${esc(partner())}. ${h.last ? `עודכנה ${ago(h.last)}.` : ''}`}</p><div class="row"><button class="b2" data-act="now">עדכון עכשיו</button><button class="b3 bad" data-act="leave">ניתוק הטלפון</button></div></section>
    <section class="pn"><h2>מראה</h2><div class="seg">${seg('light', 'בהיר')}${seg('dark', 'כהה')}${seg('system', 'לפי המכשיר')}</div><label class="sw">אנימציית מברשות ברקע<input type="checkbox" data-set="live" ${S.set.live ? 'checked' : ''}></label></section>
    <section class="pn"><h2>מטלות מהמודל</h2><p class="txt muted">הן נכנסות דרך Eleven59 שבמחשב, ומופיעות כאן לבד. קבצים מהמודל נפתחים בדפדפן, ואולי תצטרכו להתחבר שם למודל.</p></section>`;
  },
  welcome() {
    if (!standalone && IOS && !window.__stay) return `<div class="wel"><img src="assets/logo.svg" alt="Eleven59"><section class="pn"><h2>מוסיפים למסך הבית</h2><ol><li>לוחצים על כפתור השיתוף של Safari, הריבוע עם החץ למעלה. אם לא רואים אותו, לוחצים קודם על שלוש הנקודות.</li><li>בוחרים ״הוספה למסך הבית״ (Add to Home Screen).</li><li>פותחים את Eleven59 מהאייקון החדש, ומדביקים שם את הקוד.</li></ol></section><button class="b2" data-act="stay" style="align-self:center">להמשיך כאן בדפדפן</button></div>`;
    return `<div class="wel"><img src="assets/logo.svg" alt="Eleven59"><section class="pn"><h2>חיבור לרשימה שלכם</h2><p class="txt muted">במחשב: ״הגדרות וחיבורים״, ואז ״חיבור הטלפון שלי״. מעתיקים את הקוד ומדביקים אותו כאן.</p><form id="joinf" class="stack" style="gap:10px"><input id="j-code" dir="ltr" placeholder="E59-..." aria-label="קוד" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><div class="row"><button type="button" class="b2" data-act="paste">הדבקה</button><button class="b1">חיבור</button></div></form><p class="err" id="j-err" aria-live="polite"></p></section></div>`;
  }
});
render = function (top) {
  document.body.dataset.p = Share.on() ? view.p : 'welcome'; const y = $('#main').scrollTop; $('#main').innerHTML = `<div class="wrap">${pages[view.p]()}</div>`; const b = (p, l, on) => `<button data-act="go" data-p="${p}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${l}</button>`;
  $('#nav').innerHTML = Share.on() ? b('tasks', 'מטלות', ['tasks', 'course', 'task'].includes(view.p)) + b('cal', 'תאריכים', view.p === 'cal') + b('settings', 'הגדרות', view.p === 'settings') : ''; $('#main').scrollTop = top ? 0 : y;
};
Object.assign(acts, { day: d => { day = d.d; const x = D(day); if (x.getMonth() !== month.getMonth()) month = new Date(x.getFullYear(), x.getMonth(), 1); render(); }, stay: () => { window.__stay = true; render(); }, now: async () => { toast('מעדכן...'); await Share.tick(true); render(); toast(S.share?.error || 'הרשימה מעודכנת'); },
  paste: async () => { try { const t = await navigator.clipboard.readText(); $('#j-code').value = /E59-[ab]-[a-f0-9]{32}/.exec(t)?.[0] || t.slice(0, 60); } catch { $('#j-code').focus(); $('#j-err').textContent = 'לוחצים לחיצה ארוכה על השדה ובוחרים ״הדבקה״.'; } },
  leave: () => { Share.leave(); S = { ...blank(), set: S.set }; save(true); view = { p: 'tasks', f: 'all' }; render(true); toast('הטלפון נותק. הרשימה נשארה במחשב.'); } });
const deskFile = acts.file; acts.file = d => { const f = S.tasks.flatMap(t => t.files).find(f => f.id === d.id); if (f?.url) return window.api.mSee(f.url); if (!f) return; (async () => { if (await Share.fetchFile(f) && await window.api.open(f.id, f.name)) toast('לא הצלחתי לפתוח את הקובץ.'); })(); };
window.ready();
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let fresh = false; navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); else if (fresh && !dlg.open) location.reload(); })).catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had; });
}
