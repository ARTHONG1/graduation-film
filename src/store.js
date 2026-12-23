// 작업 사본. 이 브라우저 안에만 둔다. 동의(consent)가 없거나 기한이 지났으면 쓰지 않는다. 가로판과 세로판은 서로 다른 보관함을 쓴다
const DAY = 864e5; export const DAYS = 7;
let db = null;
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open(TALL ? 'graduation-film-tall' : 'graduation-film', 1); r.onupgradeneeded = () => { r.result.createObjectStore('work', { keyPath: 'id' }); r.result.createObjectStore('file'); r.result.createObjectStore('consent'); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { db = null; }; d.onversionchange = () => { d.close(); db = null; }; ok(d); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
}).catch(e => { db = null; throw e; });
// 거래 하나가 통째로 끝나야 성공이다. 도중에 실패하면 이전 사본이 그대로 남는다
async function deal(mode, f) {
  const d = await open(), t = d.transaction(['work', 'file', 'consent'], mode, { durability: 'strict' }), end = new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = () => no(t.error ?? new Error('aborted')); }); end.catch(() => {});
  let v; try { v = await f(t.objectStore('work'), t.objectStore('file'), t.objectStore('consent')); } catch (e) { try { t.abort(); } catch {} throw t.error ?? e; } await end; return v;
}
const range = id => IDBKeyRange.bound(`${id}|`, `${id}|\uffff`), live = c => !!c && Date.now() < c.until && Date.now() > c.since - DAY;

/** 켠 날부터 7일 동안만 유효한 동의 */
export const allow = () => deal('readwrite', async (w, f, c) => { const v = { since: Date.now(), until: Date.now() + DAYS * DAY }; c.put(v, 'on'); return v; });
/** 기한이 지난 것을 지우고, 남아 있는 동의와 작업 목록을 돌려준다 */
export const look = () => deal('readwrite', async (work, file, consent) => {
  let on = await ask(consent.get('on')); if (on && !live(on)) { consent.delete('on'); on = null; }
  const all = await ask(work.getAll()), old = all.filter(w => !live(w)); for (const w of old) { work.delete(w.id); file.delete(range(w.id)); }
  return { on: on ?? null, expired: old.length, works: all.filter(live).sort((a, b) => b.at - a.at).map(({ id, at, until, once, state }) => ({ id, at, until, once, doc: state.doc, count: state.photos.filter(p => p.key).length })) };
});
/** state는 글과 배치, files는 [이름, 내용]의 목록. 이미 있는 파일은 다시 쓰지 않고 빠진 파일은 지운다. 동의가 없으면 null. once는 누를 때 한 번만 두는 하루짜리 사본 */
export const keep = (id, state, files, once = false) => deal('readwrite', async (work, file, consent) => {
  const on = await ask(consent.get('on')), at = Date.now(); if (!once && !live(on)) return null;
  const has = new Set(await ask(file.getAllKeys(range(id)))), want = new Set();
  for (const [k, v] of files) { const key = `${id}|${k}`; want.add(key); if (!has.has(key)) file.put(v, key); }
  for (const k of has) if (!want.has(k)) file.delete(k);
  const w = { id, at, once, since: once ? at : on.since, until: once ? at + DAY : on.until, state }; work.put(w); return { at, until: w.until };
});
export const load = id => deal('readonly', async (work, file) => {
  const w = await ask(work.get(id)); if (!live(w)) return null; const s = w.state;
  for (const p of [...s.photos, ...(s.music ? [s.music] : [])]) if (p.key && !(p.bytes = await ask(file.get(`${id}|${p.key}`)))) throw new Error('missing file'); return s;
});
export const drop = id => deal('readwrite', (work, file) => { work.delete(id); file.delete(range(id)); });
/** 동의까지 모두 지우고, 정말 남은 것이 없는지 센 값을 돌려준다 */
export async function wipe() { await deal('readwrite', (...all) => { for (const s of all) s.clear(); }); return deal('readonly', async (...all) => { let n = 0; for (const s of all) n += await ask(s.count()); return n; }); }
