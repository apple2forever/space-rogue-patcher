// Patch-engine tests: runs the CORE block of index.html against real disk images and compares
// the result byte-for-byte with reference builds. Disk images are NOT in this repository.
// Run: SROGUE_ROOT=/path/to/srogue node test_patcher.js
//   (SROGUE_ROOT = folder holding 800k/, extract/ and the 5.25" images used below)
const fs = require('fs'), path = require('path');
const ROOT = process.env.SROGUE_ROOT || path.resolve(__dirname, '../..');
if (!fs.existsSync(path.join(ROOT, '800k/srogue_onedisk_base.po'))) {
  console.error('Reference disk images not found. Set SROGUE_ROOT to the folder that holds 800k/ and the .dsk images.');
  process.exit(2);
}
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = html.split('/*CORE-BEGIN*/')[1].split('/*CORE-END*/')[0];
const SR = new Function('module', core + '\nreturn SRPatch;')({});
const P = id => SR.PATCHES.find(p => p.id === id);
let fail = 0;
function check(name, ok, extra) { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fail++; }
function load(rel) { const b = new Uint8Array(fs.readFileSync(path.join(ROOT, rel))); return new SR.Disk(b, rel); }
function diffCount(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n + (a.length !== b.length ? 1e9 : 0); }
const CHEATS = ['noheat', 'bay', 'armorNew', 'gates', 'saveArmor', 'saveBeam'];

// 1) 1장 기본 디스크 + 치트 6종 == 파이썬 치트판 (po, 2mg)
for (const ext of ['po', '2mg']) {
  const d = load(`800k/srogue_onedisk_base.${ext}`);
  const st = Object.fromEntries(SR.PATCHES.map(p => [p.id, SR.status(d, p).s]));
  check(`base.${ext} 상태`, st.strfix === 'done' && st.credit === 'na' && CHEATS.every(c => st[c] === 'ready'), JSON.stringify(st));
  CHEATS.forEach(c => SR.apply(d, P(c)));
  const ref = fs.readFileSync(path.join(ROOT, `800k/srogue_onedisk_cheat.${ext}`));
  check(`base.${ext} + 치트 == onedisk_cheat.${ext}`, diffCount(d.b, ref) === 0, 'diff ' + diffCount(d.b, ref));
  const st2 = CHEATS.map(c => SR.status(d, P(c)).s);
  check(`base.${ext} 적용 후 코드/데이터 패치 done`, st2.slice(0, 4).every(s => s === 'done'), st2.join(','));
}

// 2) 옛 1장 합본(문자열 수정 전 백업) → strfix + credit 자동 감지, 적용 결과 == 현재 수정본 + 문구
{
  const d = load('800k/srogue_onedisk_clean.po.bak-pre-strfix');
  check('옛 합본 strfix ready', SR.status(d, P('strfix')).s === 'ready');
  check('옛 합본 credit ready', SR.status(d, P('credit')).s === 'ready');
  SR.apply(d, P('strfix')); SR.apply(d, P('credit'));
  const ref = fs.readFileSync(path.join(ROOT, '800k/srogue_onedisk_base.po'));
  check('옛 합본 + strfix + credit == base.po', diffCount(d.b, ref) === 0, 'diff ' + diffCount(d.b, ref));
}

// 3) 5.25 DOS 순서: 순정 부트 + 코드 3종 == srogue1.dsk.bak-pre-station
{
  const d = load('srogue1 copy.dsk');
  check('5.25 부트 order=do, 종류', d.order === 'do' && SR.describe(d).kind === 'boot', d.order + ' ' + SR.describe(d).kind);
  ['noheat', 'bay', 'armorNew'].forEach(c => SR.apply(d, P(c)));
  const ref = fs.readFileSync(path.join(ROOT, 'srogue1.dsk.bak-pre-station'));
  check('5.25 부트 + 코드 3종 == bak-pre-station', diffCount(d.b, ref) === 0, 'diff ' + diffCount(d.b, ref));
}
{
  const d = load('srogue2 copy.dsk');
  ['gates', 'saveArmor', 'saveBeam'].forEach(c => SR.apply(d, P(c)));
  const ref = fs.readFileSync(path.join(ROOT, 'srogue2.dsk.bak-pre-station'));
  check('5.25 데이터 + 웜홀·세이브 == bak-pre-station', diffCount(d.b, ref) === 0, 'diff ' + diffCount(d.b, ref));
}

// 4) 값 패치: 크레딧/미사일이 SAVE 올바른 위치에 들어가는지 (파일 오프셋 기준 되읽기)
{
  const d = load('800k/srogue_onedisk_base.po');
  SR.apply(d, P('saveCredits'), 54321); SR.apply(d, P('saveMissiles'), 77);
  const c = d.rd('SAVE', 0x325) | d.rd('SAVE', 0x326) << 8;
  check('크레딧 54321 기록', c === 54321, String(c));
  check('미사일 77×3 기록', [0x32F, 0x330, 0x331].every(o => d.rd('SAVE', o) === 77));
  fs.mkdirSync(path.join(ROOT, 'work/mame/out_patcher'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'work/mame/out_patcher/values_test.po'), d.b);
}

// 5) 2장 800K 부트에 데이터 패치 → na, 모르는 바이트면 unknown
{
  const d = load('800k/srogue800k_1.po');
  check('800K 부트: gates na, credit ready', SR.status(d, P('gates')).s === 'na' && SR.status(d, P('credit')).s === 'ready');
  d.wr('MAIN', 0x12BF, 0x12);
  check('변조된 MAIN → noheat unknown', SR.status(d, P('noheat')).s === 'unknown');
  let code = ''; try { SR.apply(d, P('noheat')); } catch (e) { code = e.code + '/' + e.params.why; }
  check('unknown 적용 시 cannot/bytes 오류', code === 'cannot/bytes', code);
}
// 6) 값 범위 검사, 언어 사전 키 완전성
{
  const d = load('800k/srogue_onedisk_base.po');
  let code = ''; try { SR.apply(d, P('saveCredits'), 70000); } catch (e) { code = e.code; }
  check('크레딧 70000 → value 오류', code === 'value', code);
  const dict = new Function(html.split('<script>')[1].split('</script>')[0].split('/*CORE-END*/')[1].split('(function () {')[0] + '; return I18N;')();
  const keys = Object.keys(dict.en);
  for (const l of ['ko', 'ja']) { const miss = keys.filter(k => !(k in dict[l])); check(`I18N ${l} 키 완전`, miss.length === 0, miss.join(',')); }
  const need = SR.PATCHES.flatMap(p => ['p_' + p.id, 'p_' + p.id + '_d']).concat(SR.GROUPS.flatMap(g => ['g_' + g, 'g_' + g + '_sub']));
  const missEn = need.filter(k => !(k in dict.en)); check('I18N 패치/그룹 키 존재', missEn.length === 0, missEn.join(','));
}

// 7) 인벤토리: 현재 상태 읽기, 전부 켜기, 터보 가속 연동, 되돌리기
{
  const d = load('800k/srogue_onedisk_base.po');
  const before = SR.readItems(d), accel = d.rd('SAVE', 0x339);
  check('기본 세이브 아이템 전부 없음', before.every(x => !x), before.map(Number).join(''));
  const n = SR.apply(d, P('saveItems'), SR.ITEMS.map(() => true));
  check('21개 켜기 = 21 + 터보 가속 1 바이트', n === 22, String(n));
  check('SAVE +0x33A..0x34E 전부 1', SR.ITEMS.every((_, i) => d.rd('SAVE', 0x33A + i) === 1));
  check('터보 켜면 가속 상위 +1', d.rd('SAVE', 0x339) === ((accel + 1) & 255), accel + '→' + d.rd('SAVE', 0x339));
  fs.writeFileSync(path.join(ROOT, 'work/mame/out_patcher/items_all.po'), d.b);
  const off = SR.ITEMS.map(() => false);
  SR.apply(d, P('saveItems'), off);
  check('전부 끄면 원래 세이브와 같음', fs.readFileSync(path.join(ROOT, '800k/srogue_onedisk_base.po')).equals(Buffer.from(d.b)));
  check('변경 없으면 0바이트', SR.apply(d, P('saveItems'), off) === 0);
}

// 8) 현재 값 읽기 · 고정값 상태 · 미사일 개별 값
{
  const d = load('800k/srogue_onedisk_base.po');
  const cur = id => JSON.stringify(SR.current(d, P(id)));
  check('현재값: 크레딧 1500', cur('saveCredits') === '[1500]', cur('saveCredits'));
  check('현재값: 미사일 0/0/0', cur('saveMissiles') === '[0,0,0]', cur('saveMissiles'));
  check('현재값: 장갑 300 · 빔 1', cur('saveArmor') === '[300]' && cur('saveBeam') === '[1]', cur('saveArmor') + cur('saveBeam'));
  check('장갑 300이면 ready', SR.status(d, P('saveArmor')).s === 'ready');
  SR.apply(d, P('saveMissiles'), [1, 2, 3]);
  check('미사일 1/2/3 개별 기록', cur('saveMissiles') === '[1,2,3]', cur('saveMissiles'));
  check('같은 값 재기록 = 0바이트', SR.apply(d, P('saveMissiles'), [1, 2, 3]) === 0);
  let code = ''; try { SR.apply(d, P('saveMissiles'), [1, 2.5, 3]); } catch (e) { code = e.code; }
  check('소수 값 → value 오류', code === 'value', code);
  const c = load('800k/srogue_onedisk_cheat.po');
  check('치트판: 장갑·빔 이미 적용됨', SR.status(c, P('saveArmor')).s === 'done' && SR.status(c, P('saveBeam')).s === 'done',
    SR.status(c, P('saveArmor')).s + '/' + SR.status(c, P('saveBeam')).s);
  check('5.25 부트(세이브 없음): 세이브 패치 해당 없음', SR.status(load('srogue1 copy.dsk'), P('saveCredits')).s === 'na');
}
// 9) 명성 · 세력 평판 (SAVE +0x327/+0x328, +0x32B..+0x32D signed)
{
  const d = load('800k/srogue_onedisk_base.po');
  const cur = id => JSON.stringify(SR.current(d, P(id)));
  const raw = (o, n) => Array.from({ length: n }, (_, i) => d.rd('SAVE', o + i));
  check('새 게임: 명성 0 · 진행 5', cur('saveRepute') === '[0]' && d.rd('SAVE', 0x328) === 5, cur('saveRepute') + ' ' + d.rd('SAVE', 0x328));
  check('새 게임 평판: 해적 0 / 길드 +1 / 제국 +1', cur('saveStanding') === '[0,1,1]', cur('saveStanding'));
  SR.apply(d, P('saveRepute'), [2]);
  check('명성 2 → 진행 14 (게임 승급과 동일)', JSON.stringify(raw(0x327, 2)) === '[2,14]', JSON.stringify(raw(0x327, 2)));
  check('같은 명성 재기록 = 0바이트', SR.apply(d, P('saveRepute'), [2]) === 0);
  SR.apply(d, P('saveRepute'), [1]);
  check('명성 1 → 진행 0', JSON.stringify(raw(0x327, 2)) === '[1,0]', JSON.stringify(raw(0x327, 2)));
  SR.apply(d, P('saveRepute'), [5]);
  check('명성 5 → 진행 112', JSON.stringify(raw(0x327, 2)) === '[5,112]', JSON.stringify(raw(0x327, 2)));
  SR.apply(d, P('saveRepute'), [0]);
  check('명성 0 → 진행 5 (새 게임 값)', JSON.stringify(raw(0x327, 2)) === '[0,5]', JSON.stringify(raw(0x327, 2)));
  SR.apply(d, P('saveStanding'), [-2, 2, -1]);
  check('평판 −2/+2/−1 → FE 02 FF', JSON.stringify(raw(0x32B, 3)) === '[254,2,255]', JSON.stringify(raw(0x32B, 3)));
  check('평판 부호 읽기', cur('saveStanding') === '[-2,2,-1]', cur('saveStanding'));
  check('만치 평판(+0x32E)은 건드리지 않음', d.rd('SAVE', 0x32E) === 0xFE, d.rd('SAVE', 0x32E));
  let code = ''; try { SR.apply(d, P('saveStanding'), [0, 3, 0]); } catch (e) { code = e.code; }
  check('평판 +3 → value 오류', code === 'value', code);
  code = ''; try { SR.apply(d, P('saveRepute'), [6]); } catch (e) { code = e.code; }
  check('명성 6 → value 오류', code === 'value', code);
  SR.apply(d, P('saveStanding'), [0, 1, 1]);
  check('되돌리면 원래 세이브와 같음', fs.readFileSync(path.join(ROOT, '800k/srogue_onedisk_base.po')).equals(Buffer.from(d.b)));
}
// 10) Karonus 허브 (Q0 스테이션 10곳 + Karonus↔Zed N27 게이트) — 파이썬 make_karonus_hub.py와 같은 결과
{
  const fileBytes = (d, f) => Array.from({ length: d.files()[f].eof }, (_, i) => d.rd(f, i));
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const hubRef = path.join(ROOT, 'srogue2-karonus-hub.dsk');
  if (fs.existsSync(hubRef) && fs.existsSync(path.join(ROOT, 'srogue2.dsk'))) {
    const d = load('srogue2.dsk'), ref = load('srogue2-karonus-hub.dsk');
    check('허브: 작업 데이터 디스크 ready', SR.status(d, P('hub')).s === 'ready');
    SR.apply(d, P('hub'));
    check('허브: Q0·Q7 == make_karonus_hub.py 결과', same(fileBytes(d, 'Q0'), fileBytes(ref, 'Q0')) && same(fileBytes(d, 'Q7'), fileBytes(ref, 'Q7')));
    check('허브: 적용 후 done, 재적용 0바이트', SR.status(d, P('hub')).s === 'done' && SR.apply(d, P('hub')) === 0);
    // 예전(y=2 한 줄) 허브 디스크 → 새 배치로 옮기면 같은 결과
    const oldHub = 'srogue2-karonus-hub.dsk.bak-pre-relayout';
    if (fs.existsSync(path.join(ROOT, oldHub))) {
      const o = load(oldHub);
      check('허브: 예전 한 줄 배치 디스크 ready', SR.status(o, P('hub')).s === 'ready');
      SR.apply(o, P('hub'));
      check('허브: 예전 디스크 재배치 Q0·Q7 == 새 결과', same(fileBytes(o, 'Q0'), fileBytes(ref, 'Q0')) && same(fileBytes(o, 'Q7'), fileBytes(ref, 'Q7')));
    }
  }
  for (const rel of ['srogue2 copy.dsk', '800k/srogue_onedisk_base.po', '800k/Space Rogue 2.2mg']) {
    const d = load(rel), before = Uint8Array.from(d.b);
    check(`허브: ${rel} ready`, SR.status(d, P('hub')).s === 'ready');
    const n = SR.apply(d, P('hub'));
    const nm = o => String.fromCharCode(d.rd('Q0', o), d.rd('Q0', o + 1), d.rd('Q0', o + 2));
    const names = [];
    for (let i = 0; i < 32; i++) { const t = d.rd('Q0', 0x490 + i); if (t >= 0x10 && t <= 0x13) names.push(nm(0x520 + d.rd('Q0', 0x4B0 + i))); }
    check(`허브: ${rel} 스테이션 12곳 이름`, names.sort().join() === 'L00,L01,L10,L11,L20,L30,L31,L40,L50,L51,L60,L70', names.join());
    const gate = (q, x, y) => { for (let i = 0; i < 32; i++) if (d.rd(q, 0x490 + i) === 0x14 && d.rd(q, 0x410 + i) === x && d.rd(q, 0x430 + i) === y) { const o = 0x530 + d.rd(q, 0x4B0 + i); return [0, 1, 2, 3].map(k => d.rd(q, o + k)).join(','); } return null; };
    const at = nmL => { for (let i = 0; i < 32; i++) { const t = d.rd('Q0', 0x490 + i); if (t >= 0x10 && t <= 0x13 && nm(0x520 + d.rd('Q0', 0x4B0 + i)) === nmL) return d.rd('Q0', 0x410 + i) + ',' + d.rd('Q0', 0x430 + i); } return null; };
    const want = { L00: '7,6', L01: '4,7', L10: '11,9', L11: '13,9', L20: '5,13', L30: '8,22', L31: '10,22', L40: '16,18', L50: '23,14', L51: '25,14', L60: '26,19', L70: '27,6' };
    check(`허브: ${rel} 스테이션 좌표 (지도 배치)`, Object.keys(want).every(k => at(k) === want[k]), Object.keys(want).map(k => k + '=' + at(k)).join(' '));
    const storms = Array.from({ length: 32 }, (_, i) => d.rd('Q0', 0x490 + i)).filter(t => t === 0x64).length;
    const rocks = [[6, 4], [9, 5], [7, 6], [12, 6], [10, 7], [6, 9]].filter(([x, y]) => d.rd('Q0', (31 - y) * 32 + x) !== 125).length;
    check(`허브: ${rel} 이온 스톰 0개, Hiathra 자리 소행성 정리, 블랙홀 칸 유지`, storms === 0 && rocks === 0 && d.rd('Q0', (31 - 5) * 32 + 10) === 11, `storms ${storms} rocks ${rocks}`);
    check(`허브: ${rel} 게이트 쌍`, gate('Q0', 28, 4) === '7,10,5,1' && gate('Q7', 10, 5) === '0,28,4,1', gate('Q0', 28, 4) + ' / ' + gate('Q7', 10, 5));
    const dq = ['Q0', 'Q7'].reduce((a, f) => a + Array.from({ length: 1536 }, (_, i) => d.fileAddr(f, i)).filter(x => d.b[x] !== before[x]).length, 0);
    check(`허브: ${rel} Q0·Q7 밖은 그대로`, diffCount(d.b, before) === dq && dq === n, `diff ${diffCount(d.b, before)} q ${dq} n ${n}`);
  }
}
// 11) 함장 이름 (SAVE +0x30E = $15BC, 12바이트: 최대 11글자 + 0)
{
  for (const rel of ['srogue2 copy.dsk', '800k/srogue_onedisk_base.po']) {
    const d = load(rel), before = Uint8Array.from(d.b), p = P('saveName');
    const st = SR.status(d, p);
    check(`이름: ${rel} ready, 현재 이름 읽기`, st.s === 'ready' && typeof st.cur[0] === 'string' && st.cur[0].length > 0, JSON.stringify(st));
    check(`이름: ${rel} 같은 이름이면 0바이트`, SR.apply(d, p, [st.cur[0]]) === 0);
    SR.apply(d, p, ['ZED HUNTER']);
    const raw = Array.from({ length: 12 }, (_, i) => d.rd('SAVE', 0x30E + i));
    check(`이름: ${rel} 기록 = ASCII + 0 채움`, JSON.stringify(raw) === JSON.stringify([...Buffer.from('ZED HUNTER'), 0, 0]), JSON.stringify(raw));
    check(`이름: ${rel} 되읽기`, SR.current(d, p)[0] === 'ZED HUNTER');
    const inName = Array.from({ length: 12 }, (_, i) => d.fileAddr('SAVE', 0x30E + i));
    check(`이름: ${rel} 이름 칸 밖은 그대로`, Array.from(d.b).every((v, x) => v === before[x] || inName.includes(x)));
    SR.apply(d, p, ['ABCDEFGHIJK']);
    check(`이름: ${rel} 11글자 + 0`, SR.current(d, p)[0] === 'ABCDEFGHIJK' && d.rd('SAVE', 0x30E + 11) === 0 && d.rd('SAVE', 0x30E + 12) === before[d.fileAddr('SAVE', 0x30E + 12)]);
    SR.apply(d, p, [st.cur[0]]);
    check(`이름: ${rel} 되돌리면 원래 디스크와 같음`, diffCount(d.b, before) === 0, diffCount(d.b, before));
    for (const bad of ['ABCDEFGHIJKL', 'R2D2', 'abc', '   ', '']) {
      let code = ''; try { SR.apply(d, p, [bad]); } catch (e) { code = e.code; }
      check(`이름: "${bad}" → name 오류`, code === 'name', code);
    }
  }
  check('이름 정리: 소문자 → 대문자, 그 밖의 문자 제거, 11자', SR.cleanName('Han Solo-2 the 3rd!', 11) === 'HAN SOLO TH');
}
console.log(fail ? `\n${fail}건 실패` : '\n전부 통과');
process.exit(fail ? 1 : 0);
