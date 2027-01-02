"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history110/' + key + '.json')
        for n in [32, 110]:
            still(f'history110/R{n}/{key}-medium-hq')
    for key in ('native-order', 'native-votes', 'solar-labels', 'solar-votes', 'reef-labels', 'reef-votes'):
        stage(key + '.json')
    for trial, views in [
        ('solar', 'C-medium C-player G-medium I-medium J-focus H-focus'),
        ('reef', 'D-medium D-player L-medium L-side D-trail95-trail J-medium')
    ]:
        stage(f'patches/{trial}.patch')
        for view in views.split():
            still(f'{trial}/{view}-hq')
    still('reef/D-trail95-trail-classic')
    for run in ('forward', 'reverse'):
        stage(f'aa110/{run}/J.json')
        for side in 'AB':
            still(f'aa110/{run}/{side}/J-medium-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (109, 110):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 109, 110]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials110/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(110, 'FCDGAEIBJLKH', supplemental)
