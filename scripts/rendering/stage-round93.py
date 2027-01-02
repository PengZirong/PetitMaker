"""Select public R93 evidence only, including the fixed twelve comparison saves.

Usage: python3 scripts/rendering/stage-round93.py <working tree> <new folder>
The working tree contains audit51, audit92, audit93, trials92/93 and twelve.
Run after rendering, blind evaluation and timing. Save space by staging on the
same filesystem as the captures. Only write to the new folder.
"""
from review_stage import stage_review


def supplemental(stage, still, timed):
    for key in 'DFGL':
        timed('isolated/audit-pairs93', key)
    for key in 'DCG':
        for view in (['medium', 'player'] if key in 'DC' else ['medium', 'focus', 'side']):
            still(f'control/{key}-{view}-hq')
    for key in 'CG':
        for n in [51, 92, 93]:
            for view in ['detail92', 'oblique92']:
                for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                    still(f'trials93/probes/lens/{n}/{key}-{view}-{mode}')


stage_review(93, 'LGFD', supplemental)
