"""Stage explicit public files only. No recursive walks over the workspace."""
import json
import os
import shutil
import sys
from hashlib import sha256
from pathlib import Path
from errno import EXDEV


def stage_review(number, reverse, extra=None):
    root, dest = map(Path, sys.argv[1:])
    rounds = (number - 1, number)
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
        for n in map(str, rounds):
            still(folder + '/R' + n + stem + 'hq')
        stage(folder + f'/R{rounds[0]}' + stem + 'classic.png')

    for name in ['order.json', 'trees.json', 'catalog/catalog.json', 'blind-hashes.json',
                 f'trials{number}/source/summary.json', f'trials{number}/source/local.json',
                 f'trials{number}/source/margin.json', f'trials{number}/probes/weather/stats.json']:
        stage(name)
    for key in 'ABCDEFGHIJKL':
        stage(f'twelve/{key}.json')
        stage(f'ratings/{key}.json')
        stage(f'audit-board{number}/{key}.json')
        timed(f'audit-pairs{number}', key)
        if key in reverse:
            timed(f'audit-pairs{number}-reverse', key)
        for n in rounds:
            stage(f'trials{n}/source/{key}-sources.json')
            for mode in ['classic', 'hq']:
                stage(f'audit{n}/{key}-medium-{mode}-roads.json')
            stage(f'audit{n}/{key}-medium-hq-video.json')
            stage(f'audit{n}/{key}-medium-hq.mp4')
        for view in (['medium', 'player'] if key in 'ABCD' else ['medium', 'focus', 'side']):
            stem = f'{key}-{view}-'
            still('audit51/' + stem + 'classic')
            for n in rounds:
                for mode in ['classic', 'hq']:
                    still(f'audit{n}/' + stem + mode)
    for n in rounds:
        for mode in ['night', 'sunset', 'snow', 'ungraded', 'hq']:
            still(f'trials{number}/probes/weather/{n}/J-focus-{mode}')
    if extra:
        extra(stage, still, timed)
    print(json.dumps({'objects': len(seen), 'bytes': sum(p.stat().st_size for p in seen.values())}))
