"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history108/' + key + '.json')
        for n in [32, 108]:
            still(f'history108/R{n}/{key}-medium-hq')
    stage('foam-order.json')
    still('return-control/F-side-hq')
    stage('patches/foam.patch')
    for key in 'AD':
        still(f'foam/{key}-medium-hq')
    for time in ('2', '2.25', '2.5', '2.75'):
        for key in 'HK':
            still(f'foam/{time}/{key}-focus-hq')
    for n in [107, 108, 'release']:
        for key in 'EK':
            still(f'night/{n}/{key}-focus-night')
    stage('native-order.json')
    stage('native-votes.json')
    for trial in ['sort', 'mask']:
        stage(f'patches/{trial}.patch')
        for view in ('medium', 'player'):
            for mode in ('classic', 'hq'):
                still(f'{trial}/check/C-{view}-{mode}')
        stage(f'{trial}/check/C-medium-hq.mp4')
        stage(f'{trial}/check/C-medium-hq-video.json')
        timed(trial + '/audit-pairs108', 'C')
        timed(trial + '/audit-pairs108-reverse', 'C')
    for n in [107, 108]:
        for time in ('2', '2.25', '2.5', '2.75'):
            for key in 'HK':
                still(f'trials108/probes/wake/{n}/{time}/{key}-focus-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (107, 108):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 107, 108]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials108/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(108, 'FCDGAEIBJLKH', supplemental)
