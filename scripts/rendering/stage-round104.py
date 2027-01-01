"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history104/' + key + '.json')
        for n in [32, 104]:
            still(f'history104/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/screen.patch')
    stage('patches/solar.patch')
    still('isolated/check/J-medium-hq')
    still('compact/check/J-medium-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (103, 104):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 103, 104]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials104/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'DCG':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs104', key)
        still(f'compact/check/{key}-medium-hq')
        timed('compact/audit-pairs104', key)


stage_review(104, 'FCDGAEIBJLKH', supplemental)
