#!/usr/bin/env python3
"""The small pictures in the swap list (v0.70): one sheet of 107 stills per look, twenty looks.

    python3 claude/figs-src/thumbs.py [REPO]     needs ffmpeg, node and Pillow

Writes figs/<SWAP_PICS.file>-<m|f>-<dark|light>-<color>.webp, 12 across, in the order of SWAP_PICS.ids
in js/swaps.js. The still is the end of a move's first phase, where it looks most like itself.
A sheet that changes gets a new name in SWAP_PICS.file, never the old one: phones keep these files
(js/figplay.js). A new move goes at the end of SWAP_PICS.ids, then a new name and this script.
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

R = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..'))
S, ACROSS = 216, 12
js = "const fs=require('fs');const r=f=>fs.readFileSync(process.argv[1]+'/js/'+f,'utf8');console.log(JSON.stringify(new Function(r('figlist.js')+r('swaps.js')+';return {list:FIG_LIST,pics:SWAP_PICS}')()))"
D = json.loads(subprocess.check_output(['node', '-e', js, R]))
IDS, NAME = D['pics']['ids'], D['pics']['file']
LOOKS = [f'{b}-{t}-{c}' for b in 'mf' for t in ('dark', 'light') for c in ('power', 'hyper', 'cal', 'core', 'kb')]

def tile(tmp, i, look):
    f = D['list'][i]
    base = f['pics'][0][0] if f.get('pics') else f.get('file', i)
    p, out = f'{R}/figs/{base}-{look}', f'{tmp}/{i}-{look}.png'
    if f.get('pics') or f.get('still'):
        Image.open(p + '.webp').convert('RGB').resize((S, S), Image.LANCZOS).save(out)
    else:
        at = 0.3 if f.get('walk') else min((f.get('seq') or [[0, 0]])[0][1] + 0.1, f['d'] - 0.2)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(at), '-i', p + '.mp4', '-frames:v', '1', '-vf', f'scale={S}:{S}:flags=lanczos', out], check=True)
    return Image.open(out).convert('RGB')

with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(4) as pool:
    for look in LOOKS:
        sheet = Image.new('RGB', (S * ACROSS, S * -(-len(IDS) // ACROSS)), (17, 19, 22) if '-dark-' in look else (225, 228, 232))
        for k, im in enumerate(pool.map(lambda i: tile(tmp, i, look), IDS)):
            sheet.paste(im, (k % ACROSS * S, k // ACROSS * S))
        out = f'{R}/figs/{NAME}-{look}.webp'
        sheet.save(out, quality=80, method=6)
        print(look, os.path.getsize(out) // 1024, 'KB', flush=True)
