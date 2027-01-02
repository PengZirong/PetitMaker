"""Only public captures and the separate fog depth trial."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/fog.patch')
    still('audit97/E-focus-hq')
    for n in [99, 100]:
        for mode in ['classic', 'hq']:
            stage(f'porch/{n}-{mode}/pose.json')
            stage(f'porch/{n}-{mode}/porch.png')
    for key in 'CDGK':
        for n in [51, 99, 100]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials100/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'GECJ':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs100', key)


stage_review(100, 'FCDGAEIBJLKH', supplemental)
