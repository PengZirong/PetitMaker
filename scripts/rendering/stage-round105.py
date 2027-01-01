"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history105/' + key + '.json')
        for n in [32, 105]:
            still(f'history105/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/simple.patch')
    stage('patches/solar.patch')
    for name in ('solar', 'porch'):
        prefix = f'components/{name}/audit-pairs104/'
        stage(prefix + 'F.json')
        stage(prefix + 'F-bindings.json')
        for version in [103,104]:
            still(prefix + f'R{version}/F-medium-hq')
        stage(prefix + 'R103/F-medium-classic.png')
    for key in 'AEC':
        prefix = 'components/audit-pairs104-components/'
        stage(prefix + key + '.json')
        stage(prefix + key + '-bindings.json')
        for version in ['103', 'intermediate', '104']:
            still(prefix + f'R{version}/{key}-medium-hq')
        stage(prefix + f'R103/{key}-medium-classic.png')
    for n in ('32', '104', '104solo'):
        still('cost/' + n + '/C-medium-hq')
        stage('cost/' + n + '/C-medium-hq-groups.json')
    still('isolated/check/J-medium-hq')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (104, 105):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 104, 105]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials105/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'CGI':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs105', key)


stage_review(105, 'FCDGAEIBJLKH', supplemental)
