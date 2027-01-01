"""Stage only the public scenes, both diagnostic runs and the fixed review."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    for name in ['patches/lighting-off.patch', 'patches/compact.patch', 'crown.json', 'corners.json']:
        stage(name)
    for key in 'CDGK':
        for n in [51, 95, 96]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials96/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'FCGA':
        still(f'audit94/{key}-medium-hq')
        timed('isolated/audit-pairs96', key)
    for key in 'EKDF':
        timed('compact/audit-pairs96', key)


stage_review(96, 'FCDGAB', supplemental)
