"""Select explicit public R94 evidence. Use with stage-reference94.mjs."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    for name in ["air.patch", "rigid.patch", "both.patch", "addr.patch", "check.mjs"]:
        stage("patches/" + name)
    for key in 'BEJ':
        for n in [51, 93, 94]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials94/probes/lens/{n}/{key}-photo94-{mode}')
    for key in 'AFEG':
        timed('isolated/audit-pairs94', key)
    for trial in ['air', 'rigid', 'both']:
        for key in 'BEFC':
            still(f'{trial}/{key}-medium-hq')
        still(trial + '/J-focus-hq')
        if trial != 'both':
            for stem in ['J-medium-hq', 'J-side-hq', 'J-focus-ungraded']:
                still(trial + '/' + stem)


stage_review(94, 'GEFA', supplemental)
