"""Only public captures and the crown and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'CHG':
        timed('isolated/audit-pairs114', key)
    for key in 'EFCD':
        stage('history114/' + key + '.json')
        for n in [32, 114]:
            still(f'history114/R{n}/{key}-medium-hq')
    for key in ('native-order', 'native-votes'):
        stage(key + '.json')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (113, 114):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 113, 114]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials114/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(114, 'FCDGAEIBJLKH', supplemental)
