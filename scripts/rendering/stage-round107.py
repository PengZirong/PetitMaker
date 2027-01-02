"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history107/' + key + '.json')
        for n in [32, 107]:
            still(f'history107/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/sun.patch')
    stage('patches/wake.patch')
    stage('patches/curtain-off.patch')
    for time in ('2', '2.25', '2.5', '2.75'):
        still(f'curtain-off/{time}/K-focus-hq')
    for n in [106, 107]:
        for key in 'CE':
            stub = f'isolated/recast/{n}/{key}-medium-hq'
            still(stub)
            stage(stub + '-recast.json')
    for key in 'CEHJ':
        for mode in ('classic', 'hq'):
            still(f'isolated/check/{key}-medium-{mode}')
        for suffix in ('tiles', 'sources'):
            stage(f'isolated/check/{key}-{suffix}.json')
        if key != 'J':
            timed('isolated/audit-pairs107', key)
            timed('isolated/audit-pairs107-reverse', key)
    for n in [106, 107]:
        for time in ('2', '2.25', '2.5', '2.75'):
            for key in 'HK':
                still(f'trials107/probes/wake/{n}/{time}/{key}-focus-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (106, 107):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 106, 107]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials107/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(107, 'FCDGAEIBJLKH', supplemental)
