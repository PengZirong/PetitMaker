"""Only public captures and the separate phase and canopy trials."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/phase.patch')
    stage('patches/canopy.patch')
    still('audit97/E-focus-hq')
    for key in 'CDGK':
        for n in [51, 98, 99]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials99/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for folder in ('isolated', 'compact'):
        for key in 'GECJ':
            still(f'{folder}/check/{key}-medium-hq')
            timed(f'{folder}/audit-pairs99', key)


stage_review(99, 'FCDGAEIBJLKH', supplemental)
