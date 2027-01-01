"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history103/' + key + '.json')
        for n in [32, 103]:
            still(f'history103/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/fruit.patch')
    stage('patches/flat.patch')
    still('isolated/check/J-medium-hq')
    still('compact/check/J-medium-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (102, 103):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 102, 103]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials103/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'CGK':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs103', key)
        still(f'compact/check/{key}-medium-hq')
        timed('compact/audit-pairs103', key)


stage_review(103, 'FCDGAEIBJLKH', supplemental)
