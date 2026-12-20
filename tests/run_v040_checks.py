#!/usr/bin/env python3
"""스타캣 v0.4.0 정적·엔진 검증 (브라우저 스모크는 별도)."""
import pathlib, re, subprocess, sys, json
root = pathlib.Path(__file__).resolve().parent.parent
fails = []
def check(name, cond):
    print(('PASS' if cond else 'FAIL'), name)
    if not cond: fails.append(name)
idx = (root/'index.html').read_text(); app = (root/'js/app.js').read_text()
sw = (root/'sw.js').read_text(); man = (root/'manifest.json').read_text()
icons = (root/'js/icons.js').read_text(); css = (root/'css/style.css').read_text()
check('APP_VERSION 0.4.0', "APP_VERSION = '0.4.0'" in app)
check('cache buster 0.4.0 only', '?v=0.3' not in idx+app+sw+man+css)
check('sw VERSION', "starcat-v0.4.0" in sw and './js/icons.js?v=0.4.0' in sw)
check('icons.js loaded before app.js', idx.index('js/icons.js') < idx.index('js/app.js'))
names = re.findall(r"^    (\w+): '", icons, re.M)
check('icons 19종', len(names) == 19 and set(names) == set('calendar flame paw map cat moon halfMoon fullMoon galaxy sound soundOff star sparkle heart heartOff bulb zoom save lock'.split()))
check('hearts max 9', 'hearts: { max: 9' in app and '고양이 목숨 9개' in app)
check('compact hearts HUD', 'hearts-ico' in app and "save.hearts.count + '/' + BALANCE.hearts.max" in app)
check('mode label x/star', '↻ ×/★ 전환' in idx and '순환' not in idx+app)
check('default star mode', app.count("setMode('star')") >= 3)
check('stage2 guide', '2판부터는 ★ 배치 모드로 시작해요' in app)
check('wrong-star auto cleanup', 'restoreAuto' in app and '다른 별(아직 판에 있는 별)' in app)
check('first-run start button', "'시작하기 '" in app and 'freshUser' in app)
check('arin lore', '별을 감아 주는 아침 고양이' in app and '발바닥 하나만큼의 사이' in app)
check('bgm/sfx toggles', 'settings.bgm' in app and 'settings.sfx' in app and 'openSoundModal' in app and 'bgmStart' in app)
check('no emoji UI', not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx+app))
check('manifest no svg icon', 'icon.svg' not in man and 'icon.svg' not in idx and 'icon.svg' not in sw)
check('icon files exist', all((root/f'icons/{n}').exists() for n in ['icon-512.png','icon-192.png','icon-maskable-512.png','apple-touch-icon-180.png','icon-48.png']))
check('svg icon files removed', not (root/'icons/icon.svg').exists() and not (root/'icons/icon-maskable.svg').exists())
# precache bundle < 1MB
tot = 0
for a in re.findall(r"'\./([^']+)'", sw):
    f = a.split('?')[0] or 'index.html'
    tot += (root/f).stat().st_size
print('precache bytes', tot)
check('precache < 1MB', tot < 1_000_000)
# JS syntax
for f in sorted((root/'js').glob('*.js')) + [root/'sw.js']:
    r = subprocess.run(['node','--check',str(f)], capture_output=True)
    check(f'node --check {f.name}', r.returncode == 0)
# engine: 24 puzzles unique solution
node = r'''
global.window = {};
require(process.argv[1] + '/js/puzzles.js');
const E = require(process.argv[1] + '/js/engine.js');
const P = global.window.STARCAT_PUZZLES;
let ok = 0;
for (const p of P) { if (E.countSolutions(p, {limit:2}) === 1) ok++; else console.log('not unique', p.id); }
console.log('unique', ok + '/' + P.length);
process.exit(ok === P.length && P.length === 24 ? 0 : 1);
'''
r = subprocess.run(['node','-e',node,str(root)], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip())
check('24판 유일해', r.returncode == 0)
print('FAILURES', len(fails), fails)
sys.exit(1 if fails else 0)
