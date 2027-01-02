"""Stage just the public fixtures, verification records and scoped trial."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('patches/contact.patch')
    stage('crown.json')
    for key in 'CDGK':
        for mode in ['classic', 'hq']:
            still(f'final-photos/{key}-trail95-trail-{mode}')
        for n in [51, 94, 95]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials95/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'FEGC':
        timed('isolated/audit-pairs95', key)


stage_review(95, 'FCDG', supplemental)
