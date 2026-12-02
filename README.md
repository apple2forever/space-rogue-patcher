# Space Rogue Disk Patcher

**English** · [한국어](#한국어) · [日本語](#日本語)

A single-page tool that applies optional patches to your own disk image of *Space Rogue* (Apple II, Origin Systems, 1989).
Drop the image in, tick the patches you want, and download the patched copy. Everything runs in the browser; nothing is uploaded.

**Use it:** open `index.html` (works from GitHub Pages or straight from disk). Add `?lang=en`, `?lang=ko` or `?lang=ja` to force a language.

**Two pages**
- `index.html` — **Disk Patcher**: optional patches for one disk image.
- `merge.html` — **One-Disk Builder**: drop the two disks of the 800K release you own and get a single disk that boots and plays without swapping. It copies the data disk into the boot disk, then patches the game's disk routine (25 bytes), the file prefix (1 byte) and the text-block pointer (2 bytes). Your saved game is carried over. Open the result in the patcher to add more patches.

### Supported images
- 800K 3.5" release: `.po` / `.2mg`, either the two-disk set or a merged single disk
- 5.25" release: `.dsk` / `.do` (DOS order) or `.po`

For a two-disk set, patch each disk separately. Patches whose files are not on the dropped disk are skipped.

### Patches
| Group | Patch |
|---|---|
| Game rules | No beam overheating · 200-slot missile bay · New Game max armor 32000 |
| Voyage | All 18 Malir Gate wormholes shortened to 1 light-year |
| Voyage | Karonus hub: the other ten docking stations added to the starting system Karonus at their home systems' map positions (Hiathra moved, Karonus ion storms removed), plus a 1 light-year Karonus ↔ Zed N27 gate (original gates and ending unchanged) |
| Saved game (Old Game) | Captain name (A–Z and spaces, up to 11) · Credits (any value 0–65535) · Max armor 32000 · Hidden beam level 5 · Missiles on board (0–255 each) · Repute (Unknown … Invincible) · Standing with pirates, Guild and Imperium (−2 hated … +2 ally) |
| Inventory (Old Game) | Turn each of the 5 ship-equipment items and 16 personal possessions on or off (shows what the save holds now) |
| Disk fixes (shown only when relevant) | Station-walking fix for merged single-disk images · Restore the original MicroDos title credit on the 800K release |

Code patches are written only when the original bytes match exactly, so an unknown version is left untouched.
Saved-game patches take effect when you continue with Old Game. Most personal possessions are story items; adding or removing them can change how the story plays out. Current armor still starts at 300; only the maximum changes.

### No game data here
This repository contains no game files or disk images. Bring your own. `.gitignore` blocks disk-image extensions.
*Space Rogue* is a trademark of its respective owners; this project is not affiliated with them.

### Disclaimer
This is an unofficial fan-made tool, provided **as is, without warranty of any kind**. Patching changes the game's code and saved data and can cause errors, crashes, corrupted saves or a game that can no longer be finished.
You use it at your own risk. The authors accept no responsibility for any damage or loss, including damaged disk images, lost saved games or lost progress. **Always keep your original image and patch a copy.**
Not affiliated with or endorsed by Origin Systems or any current rights holder of *Space Rogue*. Use only disk images you are entitled to use.

### License
The patcher's own code is released under the [MIT License](LICENSE). It covers this tool only, not *Space Rogue* or any game data.

### Tests
`SROGUE_ROOT=/path/to/images node test_patcher.js` and `node test_merge.js` check the patch engine and the one-disk builder against reference images byte for byte. It needs local disk images that are not in this repository, so it only runs for the maintainer.

---

## 한국어

*Space Rogue*(Apple II, Origin Systems, 1989) 디스크 이미지에 원하는 패치만 골라 적용하는 한 페이지짜리 도구입니다.
이미지를 끌어다 놓고 패치를 체크한 뒤 내려받으면 됩니다. 모든 처리는 브라우저 안에서 하며 파일을 어디에도 올리지 않습니다.

- **사용법:** `index.html`을 엽니다(GitHub Pages 또는 로컬 파일). `?lang=ko`로 언어를 고정할 수 있습니다.
- **1장 합치기:** `merge.html`에 갖고 계신 800K판 디스크 2장을 넣으면 바꿔 끼우지 않고 플레이하는 1장짜리 디스크를 만듭니다. 세이브는 그대로 옮겨지고, 결과물은 패처에서 더 고칠 수 있습니다.
- **지원 이미지:** 800K 3.5"판 `.po`/`.2mg`(2장 세트 또는 1장 합본), 5.25"판 `.dsk`/`.do`/`.po`. 2장 세트는 디스크마다 따로 패치하세요.
- **패치:** 빔 과열 없음, 미사일 베이 200칸, 새 게임 최대 장갑 32000, 웜홀 1광년, Karonus 허브(다른 스테이션 10곳을 시작 성계의 지도 위치대로 + Zed N27 직통 게이트), 세이브 함장 이름·크레딧·최대 장갑·빔 레벨 5·미사일 수·명성·세력 평판(해적/길드/제국), 인벤토리(함선 장비 5개·소지품 16개) 켜고 끄기, 1장 합본 도보 수정, 원래 저작권 문구 복원.
- 코드 패치는 원본 바이트가 정확히 맞을 때만 적용합니다. 세이브 패치는 이어하기(Old Game)에 반영됩니다.
- 이 저장소에는 게임 파일이나 디스크 이미지가 없습니다. 본인의 이미지를 사용하세요.

**면책 조항:** 이 도구는 비공식 팬 제작물이며 어떠한 보증도 없이 있는 그대로 제공됩니다. 패치는 게임 코드와 세이브 데이터를 바꾸므로 오류, 멈춤, 세이브 손상, 진행 불가 상태를 일으킬 수 있습니다. 사용에 따른 위험은 사용자에게 있으며, 제작자는 디스크 이미지 손상, 세이브 유실, 진행 상황 손실을 포함한 어떠한 피해나 손실에도 책임을 지지 않습니다. 원본 이미지는 반드시 따로 보관하고 복사본에 패치하세요. Origin Systems 및 *Space Rogue*의 현 권리자와 관련이 없으며 이들의 승인을 받지 않았습니다.

## 日本語

*Space Rogue*（Apple II、Origin Systems、1989年）のディスクイメージに、必要なパッチだけを選んで適用する1ページのツールです。
イメージをドロップし、パッチにチェックを入れてダウンロードします。処理はすべてブラウザ内で行い、ファイルはアップロードしません。

- **使い方：** `index.html` を開きます（GitHub Pages またはローカル）。`?lang=ja` で言語を固定できます。
- **1枚にまとめる：** `merge.html` にお手持ちの 800K 版ディスク2枚を入れると、入れ替えなしで遊べる1枚のディスクを作ります。セーブデータはそのまま引き継ぎ、結果はパッチャーでさらに変更できます。
- **対応イメージ：** 800K 3.5" 版 `.po`/`.2mg`（2枚組または1枚統合版）、5.25" 版 `.dsk`/`.do`/`.po`。2枚組は1枚ずつパッチしてください。
- **パッチ：** ビーム過熱なし、ミサイルベイ 200 枠、ニューゲーム最大装甲 32000、ワームホール 1 光年、Karonus ハブ（ほかのステーション10か所を開始星系の地図どおりの位置に＋Zed N27 直通ゲート）、セーブの艦長名・クレジット・最大装甲・ビームレベル 5・ミサイル数・名声・勢力の評判（海賊／ギルド／帝国）、インベントリ（船の装備5種・所持品16種）のオン・オフ、1枚統合版の歩行修正、元の著作権表示の復元。
- コードのパッチは元のバイトが完全に一致するときだけ適用します。セーブのパッチは Old Game で反映されます。
- このリポジトリにゲームファイルやディスクイメージは含まれていません。ご自身のイメージを使ってください。

**免責事項：** このツールは非公式のファン制作物で、いかなる保証もなく現状のまま提供されます。パッチはゲームのコードとセーブデータを書き換えるため、エラー、フリーズ、セーブデータの破損、進行不能を引き起こすことがあります。ご利用は自己責任でお願いします。制作者は、ディスクイメージの破損、セーブデータや進行状況の消失を含む、いかなる損害や損失についても責任を負いません。元のイメージは必ず別に保管し、コピーにパッチを当ててください。Origin Systems および *Space Rogue* の現在の権利者とは関係がなく、その承認も受けていません。

**라이선스 / ライセンス:** 패처 코드는 [MIT 라이선스](LICENSE)입니다. 게임 자체나 게임 데이터에는 해당하지 않습니다. / パッチャーのコードは [MIT ライセンス](LICENSE) です。ゲーム本体やゲームデータには適用されません。
