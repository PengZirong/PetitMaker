"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history106/' + key + '.json')
        for n in [32, 106]:
            still(f'history106/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/depth.patch')
    stage('patches/cloud.patch')
    stage('patches/flank.patch')
    stage('pilot-order.json')
    stage('pilot-votes.json')
    for frame in ('C-medium', 'G-medium', 'I-medium', 'L-medium', 'J-medium', 'J-focus', 'J-side'):
        still(f'flank/check/{frame}-hq')
    for frame in ('J-medium', 'J-focus', 'J-side', 'C-medium', 'G-medium'):
        still(f'cloud/check/{frame}-hq')
    still('isolated/check/J-medium-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (105, 106):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 105, 106]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials106/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'CGI':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs106', key)


stage_review(106, 'FCDGAEIBJLKH', supplemental)
