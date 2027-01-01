"""Select public R93 evidence only, including the fixed twelve comparison saves.

Usage: python3 scripts/rendering/stage-round93.py <working tree> <new folder>
The working tree contains audit51, audit92, audit93, trials92/93 and twelve.
Run after rendering, blind evaluation and timing. Save space by staging on the
same filesystem as the captures. Only write to the new folder.
"""
import json
import os
import shutil
import sys
from hashlib import sha256
from pathlib import Path
from errno import EXDEV

root, dest = map(Path, sys.argv[1:])
dest.mkdir(exist_ok=False)
seen = {}


def stage(relative):
    origin, target = (root / relative).resolve(strict=True), dest / relative
    if not origin.is_file():
        raise ValueError(relative)
    target.parent.mkdir(parents=True, exist_ok=True)
    digest = sha256(origin.read_bytes()).hexdigest()
    if target.exists():
        if target.read_bytes() != origin.read_bytes():
            raise ValueError(relative)
    else:
        try:
            os.link(seen.get(digest, origin), target)
        except OSError as exc:
            if exc.errno != EXDEV:
                raise
            shutil.copyfile(origin, target)
        seen[digest] = target
    return digest


def still(stem):
    stage(stem + '.json')
    stage(stem + '.png')


def timed(folder, name):
    for suffix in ('.json', '-bindings.json'):
        stage(folder + '/' + name + suffix)
    stem = '/' + name + '-medium-'
    for n in ['92', '93']:
        still(folder + '/R' + n + stem + 'hq')
    stage(folder + '/R92' + stem + 'classic.png')


for name in ['order.json', 'trees.json', 'catalog/catalog.json', 'blind-hashes.json',
             'trials93/source/summary.json', 'trials93/source/local.json',
             'trials93/source/margin.json', 'trials93/probes/weather/stats.json']:
    stage(name)
for key in 'ABCDEFGHIJKL':
    stage(f'twelve/{key}.json')
    stage(f'ratings/{key}.json')
    stage(f'audit-board93/{key}.json')
    timed('audit-pairs93', key)
    if key in 'DFGL':
        timed('isolated/audit-pairs93', key)
        timed('audit-pairs93-reverse', key)
    for n in [92, 93]:
        stage(f'trials{n}/source/{key}-sources.json')
        for mode in ['classic', 'hq']:
            stage(f'audit{n}/{key}-medium-{mode}-roads.json')
        stage(f'audit{n}/{key}-medium-hq-video.json')
        stage(f'audit{n}/{key}-medium-hq.mp4')
    for view in (['medium', 'player'] if key in 'ABCD' else ['medium', 'focus', 'side']):
        stem = f'{key}-{view}-'
        still('audit51/' + stem + 'classic')
        for n in [92, 93]:
            for mode in ['classic', 'hq']:
                still(f'audit{n}/' + stem + mode)
        if key in 'DCG':
            still('control/' + stem + 'hq')
    if key in 'CG':
        for n in [51, 92, 93]:
            for view in ['detail92', 'oblique92']:
                for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                    still(f'trials93/probes/lens/{n}/{key}-{view}-{mode}')
for n in [92, 93]:
    for mode in ['night', 'sunset', 'snow', 'ungraded', 'hq']:
        still(f'trials93/probes/weather/{n}/J-focus-{mode}')
print(json.dumps({'objects': len(seen), 'bytes': sum(p.stat().st_size for p in seen.values())}))
