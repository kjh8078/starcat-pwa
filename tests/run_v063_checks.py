#!/usr/bin/env python3
"""스타캣 v0.6.3 검증: □ SVG 교체·접근성 라벨·이름 가림·힌트권 동선."""
import json, pathlib, re, shutil, subprocess, sys
root = pathlib.Path(__file__).resolve().parent.parent
fails=[]; passes=0
def check(name, cond, detail=''):
    global passes
    if cond: passes+=1; print('PASS',name,detail)
    else: fails.append(name); print('FAIL',name,detail)
def read(p): return (root/p).read_text(encoding='utf-8')
idx,app,css,sw,priv,ads,icons = read('index.html'),read('js/app.js'),read('css/style.css'),read('sw.js'),read('privacy.html'),read('js/ads.js'),read('js/icons.js')
man=json.loads(read('data/manifest.json'))
check('버전 0.6.3 일괄', "APP_VERSION = '0.6.3'" in app and "starcat-v0.6.3" in sw and man.get('appVersion')=='0.6.3' and (root/'CHANGELOG_v0.6.3.md').exists())
badv=[v for t in (idx,priv,sw) for v in re.findall(r'\?v=([0-9.]+)',t) if v!='0.6.3']
check('캐시버스터 잔재 0', badv==[], str(badv[:5]))
check('privacy [확인 필요] 4칸', priv.count('[확인 필요]')==4)
# glyph scan: strip comments, allow share text function + unicode escapes in sym map
def strip(s):
    s=re.sub(r'/\*.*?\*/','',s,flags=re.S); s=re.sub(r'^\s*//.*$','',s,flags=re.M); return re.sub(r'\s//[^"\']*$','',s,flags=re.M)
ui = strip(app)+strip(ads)+idx
ui = re.sub(r'function buildDailyShareText.*?\n  \}', '', ui, flags=re.S)
glyphs=re.findall(r'[★☆✦✧✕←▶→●↻↶▾✓]', ui)
check('UI 기호 문자 0건(공유문구·주석 제외)', glyphs==[], ''.join(glyphs[:20]))
check('.sym 잔존 0', '.sym' not in css and 'class="sym"' not in idx+app+ads and '--font-sym' not in css)
check('글리프 아이콘 13종', all(k in icons for k in 'gStar gStarOutline gSpark gSparkOutline gClose gBack gNext gCycle gUndo gCaret gCheck gPlay gDot'.split()))
check('라벨: 교환/보유/목표/타이머/진행', all(s in app for s in ['로 교환','보유 ','목표 ','경과 시간','완료 ','해금한 고양이']) and 'role="timer"' in idx+app)
check('이름 가림 통일', app.count('maskCatName(')>=4)
check('힌트권 모달·캡3·튜토리얼 무료', 'openHintTicketModal' in app and 'hintDaily: 3' in app and '튜토리얼 무료' in app and '힌트권이 없어요' in app)
check('힌트 중복 토스트 제거(코치 안내)', '한 번 더 누르면' in app)
# precache
prec=re.findall(r"'(\./[^']+)'", sw)
tot=0; missing=[]
for p in prec:
    f=root/p[2:].split('?')[0]
    if f.exists(): tot+=f.stat().st_size
    else: missing.append(p)
check('precache 존재·1MB 미만', not missing and tot<1_000_000, f'{tot:,}B missing={missing[:3]}')
node=shutil.which('node')
check('node 존재', bool(node))
if node:
    ok=True
    for f in sorted((root/'js').glob('*.js')):
        r=subprocess.run([node,'--check',str(f)],capture_output=True,text=True)
        if r.returncode: ok=False; print(f, r.stderr[:200])
    check('JS 문법 전수', ok)
    eng=r'''
const assert=require('assert');const root=process.argv[1];global.window=global;
require(root+'/js/puzzles.js');const E=require(root+'/js/engine.js');const P=global.window.STARCAT_PUZZLES;
assert.strictEqual(P.length,24);let c=0;
for(const p of P){assert.strictEqual(E.countSolutions(p,{limit:2}),1);c++;assert.strictEqual(E.validateSolution(p,p.solution).ok,true);c++;}
console.log('ENGINE_OK',c);'''
    r=subprocess.run([node,'-e',eng,str(root)],capture_output=True,text=True)
    print(r.stdout.strip(), r.stderr.strip()[:300])
    check('엔진 24판 유일해', r.returncode==0)
print(f'\nSUMMARY PASS={passes} FAIL={len(fails)} PRECACHE={tot:,}B')
sys.exit(1 if fails else 0)
