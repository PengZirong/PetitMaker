"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history109/' + key + '.json')
        for n in [32, 109]:
            still(f'history109/R{n}/{key}-medium-hq')
    for key in ('native-order', 'native-votes', 'trial-labels', 'pilot-votes', 'tiers-labels', 'tiers-votes'):
        stage(key + '.json')
    for trial, patch in [('trial', 'crown'), ('tiers', 'tiers')]:
        stage(f'patches/{patch}.patch')
        for view in ('C-medium', 'C-player', 'G-medium', 'J-focus', 'H-focus'):
            still(f'{trial}/{view}-hq')
    stage('patches/faces.patch')
    for view in ('medium', 'player'):
        for mode in ('classic', 'hq'):
            still(f'faces/check/C-{view}-{mode}')
    stage('faces/check/C-medium-hq.mp4')
    stage('faces/check/C-medium-hq-video.json')
    timed('faces/audit-pairs109', 'C')
    timed('faces/audit-pairs109-reverse', 'C')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (108, 109):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 108, 109]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials109/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(109, 'FCDGAEIBJLKH', supplemental)
