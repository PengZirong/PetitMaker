"""Only public captures and the separate caustic motion trial."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/motion.patch')
    stage('isolated/meter100.json')
    stage('isolated/meter101.json')
    for key in 'CDGK':
        for n in [51, 100, 101]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials101/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'HKAD':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs101', key)


stage_review(101, 'FCDGAEIBJLKH', supplemental)
