// teachIO – Kern: Daten, Oberfläche, Navigation
import { appBild, logoBild, cover, ton } from './bild.js';
export class Raw { constructor(s){ this.s = s; } toString(){ return this.s; } }
export const raw = s => new Raw(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : (v === null || v === undefined || v === false) ? '' : esc(v);
export const html = (s, ...v) => new Raw(s.reduce((a, p, i) => a + val(v[i-1]) + p));
export const $ = (q, r=document) => r.querySelector(q);
export const $$ = (q, r=document) => [...r.querySelectorAll(q)];
export const uid = () => crypto.randomUUID();

/* ---------- Datum ---------- */
const p2 = n => String(n).padStart(2,'0');
export const iso = d => d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
export const day = s => { const [y,m,d] = String(s).slice(0,10).split('-').map(Number); return new Date(y, m-1, d); };
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate()+n); return iso(d); };
export const wd = s => day(s).getDay() || 7;
export const monday = s => addDays(s, 1-wd(s));
export const fmt = (s, o={day:'numeric',month:'long'}) => s ? day(s).toLocaleDateString('de-DE', o) : '';
export const short = s => fmt(s, {weekday:'short', day:'2-digit', month:'2-digit'});
export const clock = t => new Date(t).toLocaleString('de-DE', {day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
export const schoolDay = () => { const w = wd(today()); return w > 5 ? addDays(today(), 8-w) : today(); };
export const relDay = s => { const n = Math.round((day(s)-day(today()))/864e5); return n===0?'heute':n===1?'morgen':n===-1?'gestern':n>1&&n<7?'in '+n+' Tagen':short(s); };

/* ---------- Zustand und Daten ---------- */
export const TABLES = ['schools','profiles','subjects','classes','class_members','guardians','courses','course_members','timetable','substitutions','lessons','absences','assignments','documents','submissions','grades','units','progress','threads','thread_members','messages','events','posts'];
export const S = { me:null, mode:null, db:{}, prefs:{}, route:[], hold:false, ui:{}, adapter:null };
export const all = t => S.db[t] || [];
export const get = (t, id) => id ? all(t).find(r => r.id === id) : undefined;
export const where = (t, q) => all(t).filter(r => Object.keys(q).every(k => r[k] === q[k]));
export async function put(t, row){
  const old = get(t, row.id); const r = {...(old||{}), id:uid(), ...(t==='schools'?{}:{school_id:S.me.school_id}), ...row};
  try { await S.adapter.put(t, r, old); } catch(e){ toast(errText(e), true); console.error(e); return null; }
  const list = S.db[t] ||= []; const i = list.findIndex(x => x.id === r.id); if(i >= 0) list[i] = r; else list.push(r);
  return r;
}
export async function drop(t, id){
  try { await S.adapter.drop(t, id); } catch(e){ toast(errText(e), true); return false; }
  S.db[t] = all(t).filter(r => r.id !== id); return true;
}
const errText = e => /row-level|permission/i.test(e?.message||'') ? 'Dafür fehlt dir die Berechtigung.' : /quota/i.test((e?.name||'')+(e?.message||'')) ? 'Der Speicher dieses Browsers ist voll.' : /bewertet|Dokument gehört/.test(e?.message||'') ? e.message : 'Speichern hat nicht geklappt. Prüfe deine Verbindung und versuche es noch einmal.';
let prefTimer; export function pref(k, v){ if(v === undefined) return S.prefs[k]; S.prefs[k] = v; clearTimeout(prefTimer); prefTimer = setTimeout(() => S.adapter?.savePrefs(S.prefs).catch(()=>toast('Einstellung wurde nicht gespeichert.', true)), 300); applyPrefs(); }
export function applyPrefs(){ const r = document.documentElement, p = S.prefs;
  r.dataset.theme = p.theme === 'dunkel' || (p.theme !== 'hell' && matchMedia('(prefers-color-scheme:dark)').matches) ? 'dunkel' : 'hell';
  r.dataset.farbe = p.farbe || 'blau'; r.dataset.lesen = p.lesen ? 1 : ''; r.dataset.kontrast = p.kontrast ? 1 : ''; r.dataset.ruhig = p.ruhig ? 1 : ''; r.dataset.dicht = p.dicht ? 1 : '';
  r.style.fontSize = ({klein:15, normal:16, gross:18, riesig:21}[p.groesse] || 16)+'px'; }

/* ---------- Rollen und Schule ---------- */
export const ROLE = {admin:'Administration', leitung:'Schulleitung', sekretariat:'Sekretariat', lehrkraft:'Lehrkraft', schueler:'Schüler/in', eltern:'Eltern'};
export const is = { lead:() => ['admin','leitung'].includes(S.me.role), office:() => ['admin','leitung','sekretariat'].includes(S.me.role), staff:() => !['schueler','eltern'].includes(S.me.role), pupil:() => S.me.role==='schueler', parent:() => S.me.role==='eltern' };
export const name = p => p ? (p.first_name+' '+p.last_name).trim() || p.username : 'Unbekannt';
export const byName = (a, b) => (a.last_name+a.first_name).localeCompare(b.last_name+b.first_name, 'de');
export const school = () => get('schools', S.me.school_id) || {settings:{}};
export const kids = () => is.pupil() ? [S.me] : is.parent() ? where('guardians', {parent_id:S.me.id}).map(g => get('profiles', g.student_id)).filter(Boolean) : [];
export const kid = () => kids().find(k => k.id === S.ui.kid) || kids()[0];
export const subj = c => get('subjects', c?.subject_id) || {name:c?.name||'', short:'', color:'#5b6b65'};
export const membersOf = cid => where('course_members', {course_id:cid}).map(m => get('profiles', m.student_id)).filter(p => p && p.active !== false).sort(byName);
export const teaches = c => !!c && (is.lead() || (S.me.role === 'lehrkraft' && c.teacher_id === S.me.id));
export const taught = () => all('courses').filter(c => c.teacher_id === S.me.id);
export function myCourses(){ if(is.staff()){ const t = taught(); return (t.length || !is.lead() ? t : all('courses')).slice().sort((a,b)=>a.name.localeCompare(b.name,'de')); }
  const k = kid(); return where('course_members', {student_id:k?.id}).map(m => get('courses', m.course_id)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'de')); }
export const TIMES = ['08:00–08:45','08:50–09:35','09:55–10:40','10:45–11:30','11:45–12:30','12:35–13:20','14:00–14:45','14:50–15:35'];
export const times = () => school().settings?.times || TIMES;
export function slotsOn(date, filter){ return all('timetable').filter(s => s.weekday === wd(date) && filter(s)).sort((a,b)=>a.period-b.period).map(s => ({...s, course:get('courses', s.course_id), sub:all('substitutions').find(x => x.slot_id === s.id && x.date === date)})).filter(s => s.course); }
export const mySlot = () => { const ids = new Set(myCourses().map(c => c.id)); return s => ids.has(s.course_id) || all('substitutions').some(x => x.slot_id===s.id && x.teacher_id===S.me.id); };
export const holiday = d => all('events').find(e => e.kind==='ferien' && e.date <= d && (e.date_to||e.date) >= d);

/* ---------- Symbole ---------- */
const I = {
 heute:'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M9 14l2 2 4-4', plan:'M4 4h16v16H4zM4 9h16M9 9v11M15 9v11', buch:'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', heft:'M6 3h13v18H6zM9 3v18M12 8h4', stift:'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
 aufgabe:'M5 4h14v16H5zM8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M14 10h2M14 16h2', noten:'M5 20V10M12 20V4M19 20v-7', chat:'M4 5h16v11H10l-5 4v-4H4z', kalender:'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4', aushang:'M5 5h14v12l-3 3H5zM12 3v4M8 11h8M8 15h5', datei:'M3 6h6l2 2h10v11H3z',
 text:'M6 3h9l4 4v14H6zM9 11h7M9 14h7M9 17h4', tabelle:'M4 4h16v16H4zM4 9h16M4 14h16M10 4v16', folien:'M3 4h18v12H3zM12 16v4M8 20h8', notizen:'M5 3h14v18H5zM8 15c2-6 3 3 5-2s2 1 3 0', karten:'M7 7h13v13H7zM4 16V4h12', ki:'M12 3v4M12 17v4M3 12h4M17 12h4M8 8h8v8H8z', werkzeug:'M12 7v5l3 3M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
 fehlt:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-5 4-7 8-7M15 16l5 5M20 16l-5 5', schule:'M3 10l9-6 9 6M5 9v11h14V9M10 20v-6h4v6', person:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-5 4-7 8-7s7 2 8 7', zahnrad:'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', mehr:'M12 5.500v.1M12 12v.1M12 18.500v.1',
 mond:'M20 14.5A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z', sonne:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400', glocke:'M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21.500h4', spalte:'M6.500 4.500h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3zM9.500 4.500v15', warn:'M12 4l9 16H3zM12 10v4M12 17v.2',
 plus:'M12 5v14M5 12h14', x:'M6 6l12 12M18 6L6 18', links:'M15 5l-7 7 7 7', rechts:'M9 5l7 7-7 7', suche:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', muell:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', teilen:'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', laden:'M12 4v11M8 11l4 4 4-4M5 20h14', haken:'M5 12l5 5 9-10', menue:'M4 7h16M4 12h16M4 17h16', raus:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', drucken:'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', zurueck:'M8 7L4 11l4 4M4 11h10a5 5 0 0 1 0 10h-3', vor:'M16 7l4 4-4 4M20 11H10a5 5 0 0 0 0 10h3', spielen:'M7 4l13 8-13 8z', schloss:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3' };
export const ic = n => raw(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]||I.heft}"/></svg>`);
export const logo = (sz=30) => raw(`<span class="logo">${logoBild(sz)}<span>teach<b>IO</b></span></span>`);
export const appIc = id => raw(appBild(id));

/* ---------- Bausteine ---------- */
export const F = {
  wrap:(l, i, hint) => html`<label class="feld"><span>${l}</span>${i}${hint && html`<small>${hint}</small>`}</label>`,
  text:(n, l, v='', attrs='', hint) => F.wrap(l, html`<input name="${n}" value="${v}" ${raw(attrs)}>`, hint),
  date:(n, l, v='', attrs='') => F.wrap(l, html`<input type="date" name="${n}" value="${v}" ${raw(attrs)}>`),
  area:(n, l, v='', rows=4, hint) => F.wrap(l, html`<textarea name="${n}" rows="${rows}">${v}</textarea>`, hint),
  sel:(n, l, opts, v='', attrs='') => F.wrap(l, html`<select name="${n}" ${raw(attrs)}>${opts.map(([k,t]) => html`<option value="${k}" ${raw(String(k)===String(v??'')?'selected':'')}>${t}</option>`)}</select>`),
  check:(n, l, v, attrs='') => html`<label class="haken"><input type="checkbox" name="${n}" ${raw(v?'checked':'')} ${raw(attrs)}><span>${l}</span></label>` };
export const btn = (a, label, o={}) => html`<button type="button" class="btn ${o.cls||''}" data-a="${a}" ${raw(Object.entries(o.d||{}).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' '))} ${raw(o.title?`title="${esc(o.title)}" aria-label="${esc(o.title)}"`:'')}>${o.ic && ic(o.ic)}${label}</button>`;
export const leer = (t, sub, extra) => html`<div class="leer">${ic(APPS.find(a => a.id===(S.route[0]||'start'))?.icon||'datei')}<b>${t}</b><p>${sub}</p>${extra}</div>`;
export const tabs = (base, cur, list) => html`<nav class="reiter">${list.map(([k,l]) => html`<a href="#/${base}/${k}" class="${k===cur?'an':''}" ${raw(k===cur?'aria-current="page"':'')}>${l}</a>`)}</nav>`;
export const kopf = (t, sub, act) => html`<header class="kopf"><div><h1>${t}</h1>${sub && html`<p>${sub}</p>`}</div><div class="akt">${act}</div></header>`;
export const heft = (c, sub) => { const s = subj(c), t = get('profiles', c.teacher_id); return html`<a class="heft" href="#/kurse/${c.id}">${raw(cover(s.name, s.color))}<b>${c.name}</b><small>${t && avatar(t)}${sub || (t ? name(t) : 'Noch keine Lehrkraft')}</small></a>`; };
export const punkt = c => html`<i class="punkt" style="--f:${subj(c).color}" aria-hidden="true">${subj(c).short}</i>`;
export const avatar = p => html`<span class="kopfbild" style="--k:${ton(p)}" aria-hidden="true">${(p?.first_name||'?')[0]}${(p?.last_name||'')[0]}</span>`;
export const kidPick = () => kids().length > 1 ? html`<select data-c="kid" aria-label="Kind auswählen">${kids().map(k => html`<option value="${k.id}" ${raw(k.id===kid().id?'selected':'')}>${name(k)}</option>`)}</select>` : '';

let toastT; export function toast(t, bad){ const e = $('#toast'); e.textContent = t; e.className = 'da'+(bad?' schlecht':''); clearTimeout(toastT); toastT = setTimeout(() => e.className = '', bad ? 6000 : 3000); }
export function modal(title, body, o={}){
  const d = document.createElement('dialog'); d.className = 'dialog '+(o.cls||'');
  d.innerHTML = String(html`<form method="dialog"><header><h2>${title}</h2><button type="button" class="btn blank" data-zu aria-label="Schließen">${ic('x')}</button></header><div class="inhalt">${body}</div>${o.nofoot ? '' : html`<footer>${o.extra}<button type="button" class="btn" data-zu>${o.onOk?'Abbrechen':'Schließen'}</button>${o.onOk && html`<button class="btn voll ${o.danger?'rot':''}">${o.ok||'Speichern'}</button>`}</footer>`}</form>`);
  document.body.append(d); d.addEventListener('close', () => d.remove()); $$('[data-zu]', d).forEach(b => b.onclick = () => d.close());
  $('form', d).addEventListener('submit', async e => { e.preventDefault(); if(!o.onOk) return d.close(); const f = new FormData(e.target), v = Object.fromEntries(f); $$('input[type=checkbox][name]', d).forEach(c => { if(!c.value || c.value==='on') v[c.name] = c.checked; });
    const b = $('footer .voll', d); b.disabled = true; let r; try { r = await o.onOk(v, f, d); } catch(x){ console.error(x); toast('Das hat nicht geklappt.', true); r = false; } b.disabled = false; if(r !== false){ d.close(); render(); } });
  d.showModal(); if(innerWidth > 860) $('.inhalt input:not([type=radio],[type=checkbox],[type=file]),.inhalt textarea', d)?.focus(); return d; }
export const frage = (t, text, ok, fn) => modal(t, html`<p>${text}</p>`, {ok, danger:true, onOk:fn});
export function speichern(filename, data, type='text/plain;charset=utf-8'){ const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type})); a.download = filename.replace(/[\\/:*?"<>|]/g,'-'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

/* ---------- Aktionen ---------- */
const acts = {}; export const on = o => Object.assign(acts, o);
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if(b && acts[b.dataset.a]) acts[b.dataset.a](b.dataset, b, e); });
document.addEventListener('change', e => { const b = e.target.closest('[data-c]'); if(b && acts[b.dataset.c]) acts[b.dataset.c](b.dataset, b, e); });
document.addEventListener('input', e => { const b = e.target.closest('[data-i]'); if(b && acts[b.dataset.i]) acts[b.dataset.i](b.dataset, b, e); });
document.addEventListener('submit', e => { const b = e.target.closest('form[data-s]'); if(b && acts[b.dataset.s]){ e.preventDefault(); acts[b.dataset.s](Object.fromEntries(new FormData(b)), b, e); } });

/* ---------- Apps und Navigation ---------- */
export const APPS = []; export const app = a => APPS.push(a);
export const appsFor = () => APPS.filter(a => (!a.show || a.show()) && !(school().settings?.aus||[]).includes(a.id));
export const go = p => { location.hash = '#/'+p; };
let leave = null; export const onLeave = f => { leave = f; };
export const GROUPS = ['Schultag','Lernen','Arbeiten','Organisation'];
export function render(){
  if(!S.me || S.hold) return;
  const [id='start', ...rest] = S.route, list = appsFor(), a = list.find(x => x.id === id) || list[0];
  document.title = a.name+' · teachIO';
  const un = unread();
  const nav = GROUPS.map(g => { const l = list.filter(x => x.group === g && !x.hidden); return l.length ? html`<section><h3>${g}</h3>${l.map(x => html`<a href="#/${x.id}" class="${x.id===a.id?'an':''}" ${raw(x.id===a.id?'aria-current="page"':'')} title="${x.name}">${appIc(x.id)}<span>${x.name}</span>${x.id==='nachrichten' && un ? html`<b class="zahl">${un}</b>`:''}</a>`)}</section>` : ''; });
  const main = $('main'), y = main?.scrollTop;
  const demo = S.mode === 'demo' && html`<div class="demo"><span>Demo mit erfundener Schule. Ansicht als</span><select data-c="demoRolle" aria-label="Rolle wechseln">${S.adapter.users().map(u => html`<option value="${u.id}" ${raw(u.id===S.me.id?'selected':'')}>${name(u)} (${ROLE[u.role]})</option>`)}</select><button type="button" data-a="demoReset">Zurücksetzen</button></div>`;
  $('#app').innerHTML = String(html`<div class="rahmen ${a.full && rest.length ? 'voll' : ''} ${pref('schmal') ? 'schmal' : ''}"><aside id="leiste"><div class="marke"><a href="#/start" aria-label="teachIO, Startseite">${logo(28)}</a><button type="button" class="btn blank" data-a="schmal" aria-label="Leiste ein- oder ausklappen" title="Leiste ein- oder ausklappen">${ic('spalte')}</button></div>${nav}</aside>
    <div class="buehne">${demo}<div class="oben"><button type="button" class="btn blank nurhandy" data-a="menue" aria-label="Menü">${ic('menue')}</button><button type="button" class="suchknopf" data-a="suche">${ic('suche')}<span>In teachIO suchen</span><kbd>Strg K</kbd></button><div class="rechts"><button type="button" class="btn blank" data-a="hell" aria-label="Hell oder dunkel" title="Hell oder dunkel">${ic(document.documentElement.dataset.theme==='dunkel'?'sonne':'mond')}</button><a class="btn blank glocke ${un?'neu':''}" href="#/nachrichten" aria-label="${un ? un+' ungelesene Nachrichten' : 'Nachrichten'}" title="Nachrichten">${ic('glocke')}</a><a class="ich" href="#/einstellungen" title="Konto und Einstellungen">${avatar(S.me)}<span>${name(S.me)}<small>${ROLE[S.me.role]}</small></span></a></div></div>
    <main tabindex="-1" data-app="${a.id}">${safeView(a, rest)}</main></div></div>`);
  if(render.last === location.hash && y) $('main').scrollTop = y; render.last = location.hash;
  try { a.mount?.($('main'), rest); } catch(e){ console.error(e); }
}
function safeView(a, rest){ try { return a.view(rest); } catch(e){ console.error(e); return leer('Diese Seite konnte nicht geladen werden', 'Lade die Seite neu. Deine gespeicherten Daten sind nicht betroffen.'); } }
export function unread(){ return where('thread_members', {user_id:S.me.id}).filter(m => all('messages').some(x => x.thread_id===m.thread_id && x.author_id!==S.me.id && Date.parse(x.created_at) > Date.parse(m.last_read||0))).length; }
export function route(){ const f = leave; leave = null; try { f?.(); } catch(e){ console.error(e); } S.hold = false; $$('dialog[open]').forEach(d => d.close()); S.route = location.hash.replace(/^#\/?/,'').split('/').filter(Boolean).map(decodeURIComponent); render(); }
on({
  menue(){ $('#leiste').classList.toggle('auf'); }, schmal(){ if(innerWidth <= 860) return $('#leiste').classList.remove('auf'); pref('schmal', !pref('schmal')); render(); }, hell(){ pref('theme', document.documentElement.dataset.theme==='dunkel' ? 'hell' : 'dunkel'); render(); }, kid(d, el){ S.ui.kid = el.value; render(); },
  suche(){ const items = () => [...appsFor().map(a => ({t:a.name, s:'App', h:a.id})), ...myCourses().map(c => ({t:c.name, s:'Kurs', h:'kurse/'+c.id})), ...all('documents').filter(d=>!d.trashed).map(d => ({t:d.title, s:'Dokument', h:'dokument/'+d.id})), ...all('assignments').map(x => ({t:x.title, s:'Aufgabe', h:'aufgaben/'+x.id})), ...(is.office() ? all('profiles').map(p => ({t:name(p), s:ROLE[p.role], h:'verwaltung/person/'+p.id})) : [])];
    const d = modal('Suchen', html`<input class="gross" id="sq" placeholder="App, Kurs, Dokument oder Person" autocomplete="off" aria-label="Suchbegriff"><div id="sr" class="treffer"></div>`, {nofoot:true}); const q = $('#sq', d), r = $('#sr', d);
    const show = () => { const t = q.value.toLowerCase().trim(); r.innerHTML = String(html`${items().filter(x => x.t.toLowerCase().includes(t)).slice(0, 9).map(x => html`<a href="#/${x.h}"><b>${x.t}</b><small>${x.s}</small></a>`)}`) || '<p class="grau">Nichts gefunden.</p>'; };
    q.oninput = show; r.onclick = () => d.close(); q.onkeydown = e => { if(e.key==='Enter'){ e.preventDefault(); const a = $('a', r); if(a){ location.hash = a.getAttribute('href'); d.close(); } } }; show(); q.focus(); } });
document.addEventListener('keydown', e => { if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k' && S.me && !$('dialog')){ e.preventDefault(); acts.suche(); } });
addEventListener('hashchange', () => S.me && route());
