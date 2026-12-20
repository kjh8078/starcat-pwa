#!/usr/bin/env python3
"""스타캣 v0.4.1 정적·엔진 검증 (디자인 패치: 냥이 발자국 · 핵심 규칙 배지 별 대비 · 버전 0.4.1)."""
import pathlib, re, subprocess, sys

root = pathlib.Path(__file__).resolve().parent.parent
fails = []


def check(name, cond):
    print(('PASS' if cond else 'FAIL'), name)
    if not cond:
        fails.append(name)


idx = (root / 'index.html').read_text(encoding='utf-8')
app = (root / 'js/app.js').read_text(encoding='utf-8')
sw = (root / 'sw.js').read_text(encoding='utf-8')
man = (root / 'manifest.json').read_text(encoding='utf-8')
css = (root / 'css/style.css').read_text(encoding='utf-8')
priv = (root / 'privacy.html').read_text(encoding='utf-8')
icons = (root / 'js/icons.js').read_text(encoding='utf-8')

check('APP_VERSION 0.4.1', "APP_VERSION = '0.4.1'" in app)
check('cache buster 0.4.1 only (no stale 0.4.0/0.3.x ?v=)', '?v=0.4.0' not in idx + app + sw + man + css + priv and '?v=0.3' not in idx + app + sw + man + css + priv and '?v=0.4.1' in idx)
check('sw VERSION starcat-v0.4.1', "var VERSION = 'starcat-v0.4.1';" in sw)
check('sw ASSETS match ?v=0.4.1 · skipWaiting · old cache cleanup', "?v=0.4.1" in sw and 'self.skipWaiting()' in sw and "indexOf('starcat-') === 0 && k !== VERSION" in sw)
check('footer v0.4.1 · privacy v0.4.1', '스타캣 프로토타입 v0.4.1' in idx and 'v0.4.1' in priv and 'v0.4.0' not in priv)

# 1) 보드 발자국
check('board paw symbol scPaw in defs', '<symbol id="scPaw"' in app)
check('board no longer draws c-x path', 'c-x' not in app and '.c-x' not in css)
check('auto vs manual paw classes rendered', 'c-paw-auto' in app and 'c-paw-manual' in app and "href=\"#scPaw\"" in app)
check('paw size ~38% of cell', 'var psz = cs * 0.38;' in app)
check('autoCells runtime tracking (not persisted)', 'autoCells: {}' in app and 'game.autoCells' in app and 'prevAuto' in app and 'save.autoCells' not in app)
check('css paw auto: lavender translucent (.42-.48)', re.search(r'\.c-paw-auto\s*\{[^}]*opacity:\s*\.4[2-8]', css) is not None)
check('css paw manual: cream/pink clear (.78-.85)', re.search(r'\.c-paw-manual\s*\{[^}]*opacity:\s*\.8[0-5]', css) is not None)
check('example board paw (exPaw) unified', 'exPaw' in app)

# 2) 핵심 규칙 배지 별 대비
check('rs-tag star icon dark navy override', '.rules-strip .rs-tag .sc-icon path' in css and '#1e1740' in css)
check('rules strip markup intact', 'class="rules-strip"' in idx and 'data-ico="star"' in idx)

# 3) preserve: engine/puzzle untouched basics
check('icons 19종', len(re.findall(r"^    (\w+): '", icons, re.M)) == 19)
check('no emoji UI', not re.search(r'[\U0001F300-\U0001FAFF⭐]', idx + app))
check('hearts max 9 preserved', 'hearts: { max: 9' in app)

# precache bundle < 1MB
tot = 0
for a in re.findall(r"'\./([^']+)'", sw):
    f = a.split('?')[0] or 'index.html'
    tot += (root / f).stat().st_size
print('precache bytes', tot)
check('precache < 1MB', tot < 1_000_000)

# JS syntax
import os
node = '/workspace/work/tools/node/bin/node'
if not os.path.exists(node):
    node = 'node'
for f in sorted((root / 'js').glob('*.js')) + [root / 'sw.js']:
    r = subprocess.run([node, '--check', str(f)], capture_output=True)
    check(f'node --check {f.name}', r.returncode == 0)

# engine: 24 puzzles unique solution
js = r'''
global.window = {};
require(process.argv[1] + '/js/puzzles.js');
const E = require(process.argv[1] + '/js/engine.js');
const P = global.window.STARCAT_PUZZLES;
let ok = 0;
for (const p of P) { if (E.countSolutions(p, {limit:2}) === 1) ok++; else console.log('not unique', p.id); }
console.log('unique', ok + '/' + P.length);
process.exit(ok === P.length && P.length === 24 ? 0 : 1);
'''
r = subprocess.run([node, '-e', js, str(root)], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip())
check('24판 유일해', r.returncode == 0)

print('FAILURES', len(fails), fails)
sys.exit(1 if fails else 0)
