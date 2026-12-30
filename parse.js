'use strict';
// Turns Moodle pages into plain records. DOMParser documents are inert: nothing in them runs or loads.
const Parse = (() => {
  const M = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'], E = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], two = n => String(n).padStart(2, '0');
  const doc = h => new DOMParser().parseFromString(h, 'text/html'), clean = s => (s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const idOf = (h, p) => new RegExp(p.replace(/[.?/]/g, '\\$&') + '\\?(?:.*&)?id=(\\d+)').exec(h || '')?.[1];
  function date(s) {
    const m = /(\d{1,2})\s+ב?([א-תA-Za-z]+)\.?,?\s+(\d{4})(?:\D{0,4}(\d{1,2}):(\d\d)\s*(AM|PM|am|pm|לפנה|אחה)?)?/.exec(clean(s)); if (!m) return null; let mo = M.findIndex(x => x === m[2] || (x === 'מרץ' && m[2] === 'מרס')); if (mo < 0) mo = E.indexOf(m[2].slice(0, 3).toLowerCase()); if (mo < 0) return null;
    let h = m[4] === undefined ? null : +m[4]; if (h !== null && /pm|אחה/i.test(m[6] || '') && h < 12) h += 12; if (h === 12 && /am|לפנה/i.test(m[6] || '')) h = 0; return { date: `${m[3]}-${two(mo + 1)}-${two(m[1])}`, time: h === null ? '' : `${two(h)}:${m[5]}` };
  }
  const week = s => +(/^\D{0,8}?(\d{1,2})(?!\d|[/.:])/.exec(clean(s))?.[1] || 0) || '';
  function assigns(html) {
    const out = []; let sec = '';
    for (const tr of doc(html).querySelectorAll('table tr')) {
      const a = tr.querySelector('a[href*="/mod/assign/view.php"]'), id = a && idOf(a.getAttribute('href'), '/mod/assign/view.php'); if (!id) continue;
      const td = [...tr.children], i = td.findIndex(x => x.contains(a)); if (i > 0 && clean(td[0].textContent)) sec = clean(td[0].textContent);
      const st = clean(td[i + 2]?.textContent); out.push({ id, title: clean(a.textContent), section: sec, week: week(sec), ...(date(td[i + 1]?.textContent) || { date: '', time: '' }), sent: /הוגש|submitted/i.test(st) && !/טרם|לא |not |no /i.test(st) });
    } return out;
  }
  function text(el) { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('script,style').forEach(n => n.remove()); c.querySelectorAll('br').forEach(n => n.replaceWith('\n')); c.querySelectorAll('li').forEach(n => n.prepend('• ')); c.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5').forEach(n => n.append('\n')); return c.textContent.replace(/[\u200e\u200f]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 12000); }
  function assign(html) {
    const d = doc(html), lines = [...d.querySelectorAll('[data-region="activity-dates"] div,.activity-dates div')].filter(x => !x.querySelector('div')).map(x => ({ s: clean(x.textContent), v: date(x.textContent) })).filter(x => x.v), k = v => v.date + v.time;
    let open = lines.find(x => /פתח|פתיח|זמינ|open|available from/i.test(x.s))?.v; if (!open && lines.length > 1) open = lines.map(x => x.v).sort((a, b) => k(a).localeCompare(k(b)))[0];
    const box = d.querySelector('.activity-description,#intro'), files = [...new Map([...d.querySelectorAll('#region-main a[href*="/pluginfile.php/"],#intro a[href*="/pluginfile.php/"],.activity-description a[href*="/pluginfile.php/"]')].filter(a => /\/mod_assign\/intro/.test(a.getAttribute('href'))).map(a => [a.getAttribute('href').split('?')[0], a])).entries()].map(([url, a]) => { let n = url.split('/').pop(); try { n = decodeURIComponent(n); } catch { /* keep */ } return { url, name: /\.\w{1,5}$/.test(clean(a.textContent)) ? clean(a.textContent) : n }; });
    const note = box?.cloneNode(true); note?.querySelectorAll('[id^="assign_files_tree"],.fileuploadsubmission,ul.ygtvitem').forEach(n => n.remove()); return { open: open || null, notes: text(note), files };
  }
  const RES = 'a[href*="/mod/resource/view.php"],a[href*="/mod/folder/view.php"],a[href*="/mod/url/view.php"],a[href*="/mod/page/view.php"],a[href*="/pluginfile.php/"]';
  const name = a => { const c = a.cloneNode(true); c.querySelectorAll('.accesshide,.sr-only,.visually-hidden').forEach(n => n.remove()); return clean(c.textContent); }, key = u => { const m = /\/mod\/(\w+)\/view\.php\?(?:.*&)?id=(\d+)/.exec(u); return m ? m[1] + m[2] : u.split('?')[0]; };
  const pick = as => [...new Map([...as].map(x => ({ url: x.getAttribute('href'), name: name(x) })).filter(f => f.name).reverse().map(f => [key(f.url), f])).values()].reverse();
  function resources(html) {
    const out = []; let sec = ''; for (const tr of doc(html).querySelectorAll('table tr')) { const l = pick(tr.querySelectorAll(RES)); if (!l.length) continue; const td = [...tr.children], i = td.findIndex(x => x.querySelector(RES)); if (i > 0 && clean(td[0].textContent)) sec = clean(td[0].textContent); out.push({ ...l[0], section: sec, week: week(sec) }); } return out;
  }
  const STOP = new Set('מטלה מטלת מטלות הגשה הגשת להגשה תיבת תיבה פרויקט פרוייקט פרויקטים סופי סופית קורס בקורס חלק תרגיל תרגול שיעור חדש שלב קובץ עבודה עבודת בית של עם על את the and for task part lesson file pdf'.split(' '));
  const words = s => new Set(clean(s).toLowerCase().replace(/["'׳״]/g, '').split(/[^a-z0-9א-ת]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.length > 4 ? w.replace(/^[הובלמשכ]/, '') : w).filter(w => !STOP.has(w)));
  // What belongs to an assignment: its row in the lecturer's table, its unit in the course, or a clearly matching name.
  function related(a, coursePage, list) {
    const d = coursePage ? doc(coursePage) : null, link = d && [...d.querySelectorAll('a[href*="/mod/assign/view.php"]')].filter(x => idOf(x.getAttribute('href'), '/mod/assign/view.php') === String(a.id)), out = new Map(), add = (f, from) => { const k = key(f.url); if (!out.has(k)) out.set(k, { url: f.url, name: f.name, from }); };
    for (const x of link || []) { const tr = x.closest('td')?.closest('tr'); if (tr) pick(tr.querySelectorAll(RES)).forEach(f => add(f, 'week')); }
    const w = words(a.title), hit = f => [...words(f.name)].filter(x => w.has(x)).length, same = list.filter(f => (a.section && f.section === a.section) || (a.week && f.week === a.week)); for (const f of same) if (same.length <= 12 || hit(f)) add(f, 'unit');
    if (!list.length) for (const x of link || []) { const l = pick(x.closest('li.section,[data-for="section"]')?.querySelectorAll(RES) || []); if (l.length <= 12) l.forEach(f => add(f, 'unit')); }
    for (const f of list) if (hit(f) >= 2) add(f, 'name'); return [...out.values()].slice(0, 15);
  }
  function courses(html) { return [...new Map([...doc(html).querySelectorAll('a[href*="/course/view.php"]')].map(a => [idOf(a.getAttribute('href'), '/course/view.php'), clean(a.textContent)]).filter(x => x[0] && x[1])).entries()].map(([id, name]) => ({ id, name })); }
  return { key, assigns, assign, resources, related, courses, date, week };
})();
