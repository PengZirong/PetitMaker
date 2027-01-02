"""Only public captures and the root and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for view in ("medium", "focus", "side"):
        still(f"audit111/J-{view}-hq")
    for key in 'ABCDEFGHIJKL':
        still(f'audit111/{key}-medium-hq')
    for key in 'CGI':
        folder = 'audit-pairs113-components-reverse'
        name = f'{key}-medium-hq'
        still('initial/cost/' + name)
        stage(f'{folder}/{key}.json')
        stage(f'{folder}/{key}-bindings.json')
        stage(f'{folder}/R111/{key}-medium-classic.png')
        for role in ['111', 'intermediate', '113']:
            still(f'{folder}/R{role}/{name}')
    for key in 'EFCD':
        stage('history113/' + key + '.json')
        for n in [32, 113]:
            still(f'history113/R{n}/{key}-medium-hq')
    for key in ('native-order', 'native-votes', 'contact-key', 'contact-votes'):
        stage(key + '.json')
    for i in (1, 2, 3):
        for col in 'XY':
            stage(f'contact-blind/{i}-{col}.png')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (112, 113):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in "CGK":
        still(f"trials113/probes/lens/111/{key}-trail95-trail-hq")
    for key in 'CDGK':
        for n in [51, 112, 113]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials113/probes/lens/{n}/{key}-trail95-trail-{mode}')


stage_review(113, 'FCDGAEIBJLKH', supplemental)
