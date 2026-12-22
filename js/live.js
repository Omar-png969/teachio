// Verbindung zur echten Datenbank. Wer was sehen darf, entscheidet die Datenbank selbst.
import { S, TABLES } from './core.js';
const URL_ = 'https://wmllzcqpqmletypngjhs.supabase.co', KEY = 'sb_publishable_Oo6NUFAQ38lWkj4S6BS1Sw_LqKTJPNY';
let sb; export const client = () => sb ||= window.supabase.createClient(URL_, KEY, { auth:{ storageKey:'teachio-auth' } });
const ok = r => { if(r.error) throw r.error; return r.data; };
async function page(t){ const out = []; for(let i=0;;i+=1000){ const d = ok(await client().from(t).select('*').order('id').range(i, i+999)); out.push(...d); if(d.length < 1000) return out; } }
export const live = {
  async login(code, user, pw){ const { error } = await client().auth.signInWithPassword({ email:`${user.trim().toLowerCase()}@${code.trim().toLowerCase()}.teachio.local`, password:pw }); if(error) throw new Error(/invalid/i.test(error.message) ? 'Schulkennung, Benutzername oder Passwort stimmt nicht.' : 'Anmeldung gerade nicht möglich. Versuche es gleich noch einmal.'); },
  async start(){ const { data } = await client().auth.getSession(); const id = data?.session?.user?.id; if(!id) return null;
    const me = ok(await client().from('profiles').select('*').eq('id', id).maybeSingle()); if(!me || !me.active) return null;
    const res = await Promise.all(TABLES.map(page)); S.db = Object.fromEntries(TABLES.map((t,i) => [t, res[i]])); S.prefs = ok(await client().from('user_prefs').select('data').eq('id', id).maybeSingle())?.data || {}; return me; },
  async put(t, row, old){ if(old){ const ch = Object.fromEntries(Object.entries(row).filter(([k,v]) => k!=='id' && JSON.stringify(v)!==JSON.stringify(old[k]))); if(!Object.keys(ch).length) return; const d = ok(await client().from(t).update(ch).eq('id', row.id).select('id')); if(!d.length) throw new Error('permission'); } else ok(await client().from(t).insert(row)); },
  async drop(t, id){ const d = ok(await client().from(t).delete().eq('id', id).select('id')); if(!d.length) throw new Error('permission'); },
  async savePrefs(p){ ok(await client().from('user_prefs').upsert({ id:S.me.id, data:p })); },
  async saveAvatar(a){ ok(await client().rpc('set_avatar', { a })); },
  async reload(t){ S.db[t] = await page(t); }, async audit(){ return ok(await client().from('audit').select('*').order('id',{ascending:false}).limit(200)); },
  async accounts(body){ const { data, error } = await client().functions.invoke('konten', { body }); if(error){ let m = 'Aktion fehlgeschlagen.'; try { m = (await error.context.json()).error || m; } catch(e){} throw new Error(m); } return data; },
  async password(pw){ ok(await client().auth.updateUser({ password:pw })); },
  async upload(file, path){ ok(await client().storage.from('ablage').upload(path, file, { contentType:file.type || undefined })); }, async fileUrl(path){ return ok(await client().storage.from('ablage').createSignedUrl(path, 600)).signedUrl; }, async fileDrop(path){ ok(await client().storage.from('ablage').remove([path])); },
  watch(fn){ client().channel('live').on('postgres_changes', { event:'*', schema:'public' }, p => fn(p.table)).subscribe(); },
  async logout(){ await client().auth.signOut(); } };
