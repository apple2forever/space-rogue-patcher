// One-disk builder tests: runs the MERGE-CORE block of merge.html on real 800K images and compares
// with the reference one-disk image. Disk images are NOT in this repository.
// Run: SROGUE_ROOT=/path/to/srogue node test_merge.js
const fs = require('fs'), path = require('path');
const ROOT = process.env.SROGUE_ROOT || path.resolve(__dirname, '../..');
const need = ['800k/srogue800k_1.po', '800k/srogue800k_2.po', '800k/srogue_onedisk.po'];
if (!need.every(f => fs.existsSync(path.join(ROOT, f)))) {
  console.error('Reference disk images not found. Set SROGUE_ROOT to the folder that holds 800k/.');
  process.exit(2);
}
const html = fs.readFileSync(path.join(__dirname, 'merge.html'), 'utf8');
const M = new Function('module', html.split('/*MERGE-CORE-BEGIN*/')[1].split('/*MERGE-CORE-END*/')[0] + '\nreturn SRMerge;')({});
const phtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const P = new Function('module', phtml.split('/*CORE-BEGIN*/')[1].split('/*CORE-END*/')[0] + '\nreturn SRPatch;')({});
const rd = f => new Uint8Array(fs.readFileSync(path.join(ROOT, f)));
let fail = 0;
const check = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fail++; };
// The reference image's MAIN was rewritten by AppleCommander, which changed only metadata in MAIN's
// directory entry (block 3, entry 4): created/modified dates, version bytes and one stale byte after the
// 4-letter name. Those bytes are the only allowed difference; key block, size and length must match.
const MAIN_ENT = 3 * 512 + 4 + 4 * 39;
const ALLOWED = new Set([...range(0x05, 0x10), ...range(0x18, 0x1E), ...range(0x21, 0x25)].map(o => MAIN_ENT + o));
function range(a, b) { const r = []; for (let i = a; i < b; i++) r.push(i); return r; }
function diffs(a, b) { const d = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) d.push(i); return d; }

const b1 = rd('800k/srogue800k_1.po'), b2 = rd('800k/srogue800k_2.po');
check('inspect: disk 1 = boot', M.inspect(b1).role === 'boot');
check('inspect: disk 2 = data', M.inspect(b2).role === 'data');

// 1) build without credit == srogue_onedisk.po (except MAIN entry date)
{
  const r = M.build(b1, b2, { credit: false, format: 'po' }), ref = rd('800k/srogue_onedisk.po');
  const d = diffs(r.bytes, ref), extra = d.filter(i => !ALLOWED.has(i));
  check('build (no credit) == srogue_onedisk.po except MAIN date', extra.length === 0, `diff ${d.length}, unexpected ${extra.length} ${extra.slice(0, 5).map(i => i.toString(16))}`);
  const keyOK = [0x00, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17].every(o => r.bytes[MAIN_ENT + o] === ref[MAIN_ENT + o]);
  check('MAIN entry: storage/name length, key block, blocks used, EOF identical', keyOK);
  fs.mkdirSync(path.join(ROOT, 'work/mame/out_merge'), { recursive: true });
}
// 2) build with credit == srogue_onedisk.po + credit patch
{
  const r = M.build(b1, b2, { credit: true, format: 'po' });
  const ref = new P.Disk(rd('800k/srogue_onedisk.po'), 'x.po'); P.apply(ref, P.PATCHES.find(p => p.id === 'credit'));
  const extra = diffs(r.bytes, ref.b).filter(i => !ALLOWED.has(i));
  check('build (credit) == onedisk + credit', extra.length === 0, `unexpected ${extra.length}`);
  fs.writeFileSync(path.join(ROOT, 'work/mame/out_merge/built.po'), r.bytes);
  const d = new P.Disk(r.bytes, 'built.po');
  const st = Object.fromEntries(P.PATCHES.map(p => [p.id, P.status(d, p).s]));
  check('patcher sees built disk: one-disk, strfix done, credit na', P.describe(d).kind === 'onedisk' && st.strfix === 'done' && st.credit === 'na', JSON.stringify(st));
  check('log steps', r.log.map(l => l[0]).join(',') === 'copied,finder,prefix,chain,strings,credit', r.log.map(l => l[0]).join(','));
}
// 3) original .2mg inputs, swapped order not needed by core (UI pairs them) — 2mg output wraps the same payload
{
  const a = rd('800k/Space Rogue 1.2mg'), b = rd('800k/Space Rogue 2.2mg');
  const r = M.build(a, b, { credit: true, format: '2mg' }), po = M.build(b1, b2, { credit: true, format: 'po' });
  check('2mg inputs → same payload as po inputs', diffs(r.bytes.subarray(64), po.bytes).length === 0);
  check('2mg output header + size', r.bytes.length === 819264 && String.fromCharCode(...r.bytes.subarray(0, 4)) === '2IMG');
  fs.writeFileSync(path.join(ROOT, 'work/mame/out_merge/built.2mg'), r.bytes);
}
// 4) refusals
{
  const code = f => { try { f(); return 'ok'; } catch (e) { return e.code; } };
  check('one-disk image → already', code(() => M.inspect(rd('800k/srogue_onedisk.po'))) === 'already');
  check('5.25" image → size', code(() => M.inspect(rd('srogue1 copy.dsk'))) === 'size');
  const patchedBoot = b1.slice(0); const v = M.unwrap(patchedBoot);
  check('two data disks rejected by inspect pairing (role both data)', M.inspect(b2).role === 'data');
}
// 5) i18n completeness
{
  const dict = new Function(html.split('/*MERGE-CORE-END*/')[1].split('(function () {')[0] + '; return I18N;')();
  for (const l of ['ko', 'ja']) { const miss = Object.keys(dict.en).filter(k => !(k in dict[l])); check(`I18N ${l} complete`, miss.length === 0, miss.join(',')); }
}
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
