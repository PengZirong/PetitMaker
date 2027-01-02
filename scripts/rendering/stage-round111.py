"""Only public captures and the shoreline and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history111/' + key + '.json')
        for n in [32, 111]:
            still(f'history111/R{n}/{key}-medium-hq')
    for key in ('native-order', 'native-votes'):
        stage(key + '.json')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (110, 111):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 110, 111]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials111/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(111, 'FCDGAEIBJLKH', supplemental)
