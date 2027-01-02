"""Only public captures and the separate trunk-lighting comparison."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/trunk.patch')
    for key in 'CDGK':
        for n in [51, 96, 97]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials97/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'GCFJ':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs97', key)


stage_review(97, 'FCDGAEIBJLKH', supplemental)
