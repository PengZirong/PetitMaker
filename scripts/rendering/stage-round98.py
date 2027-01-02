"""Only public captures and the separate projection and depth conversion trials."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/projection.patch')
    stage('patches/cardinal.patch')
    for key in 'CDGK':
        for n in [51, 97, 98]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials98/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'GCFKE':
        timed('isolated/audit-pairs98', key)
    for key in 'EFJI':
        timed('compact/audit-pairs98', key)


stage_review(98, 'FCDGAEIBJLKH', supplemental)
