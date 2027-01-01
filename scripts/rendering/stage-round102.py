"""Only public captures and the isolated shader and R32 comparisons."""
from review_stage import stage_review


def supplemental(stage, still, timed):
    stage('twelve/views.json')
    for key in 'EFCD':
        stage('history102/' + key + '.json')
        for n in [32, 102]:
            still(f'history102/R{n}/{key}-medium-hq')
    stage('native-order.json')
    stage('native-votes.json')
    stage('patches/lattice.patch')
    stage('patches/turf.patch')
    stage('lens/refs/players/B.png')
    stage('lens/refs/extra-refs/P10.png')
    for view in ('B', 'G', 'G-wide'):
        for n in (101, 102):
            for mode in ('classic', 'hq'):
                for file in ('frame.png', 'pose.json'):
                    stage(f'lens/{n}-{view}-{mode}/{file}')
    for key in 'CDGK':
        for n in [51, 101, 102]:
            for mode in (['classic'] if n == 51 else ['classic', 'hq']):
                still(f'trials102/probes/lens/{n}/{key}-trail95-trail-{mode}')
    for key in 'EFHD':
        still(f'isolated/check/{key}-medium-hq')
        timed('isolated/audit-pairs102', key)
        still(f'compact/check/{key}-medium-hq')
        timed('compact/audit-pairs102', key)


stage_review(102, 'FCDGAEIBJLKH', supplemental)
