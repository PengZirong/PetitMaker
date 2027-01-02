"""Exercise reference reuse, deduplication and rejection of invalid evidence."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

script = Path(__file__).with_name('review-delta.py')
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    source = root / 'source'
    source.mkdir()
    base, delta = root / 'base.zip', root / 'delta.zip'
    with zipfile.ZipFile(base, 'w') as archive:
        archive.writestr('artifacts/visual-regression/audit92/T.png', b'old')
    for name, content in [('reuse', b'old'), ('alpha', b'new'), ('copy', b'new')]:
        (source / name).write_bytes(content)

    def invoke(operation, *paths, ok=True, archive_path=delta):
        result = subprocess.run([sys.executable, script, operation, base, archive_path, *paths], capture_output=True)
        assert (result.returncode == 0) == ok, (operation, result.stderr)

    restored = root / 'restored'
    invoke('pack', source)
    invoke('verify')
    invoke('restore', restored)
    for path in source.iterdir():
        assert path.read_bytes() == (restored / path.name).read_bytes()
    assert (restored / 'alpha').samefile(restored / 'copy')
    invoke('restore', restored, ok=False)
    saved = base.read_bytes()
    with zipfile.ZipFile(base, 'a') as archive:
        archive.writestr('unexpected', b'x')
    invoke('verify', ok=False)
    base.write_bytes(saved)

    # Reuse one file from the full base and two names from its delta.
    next_zip = root / 'next.zip'
    chain = ['--previous', delta]
    (source / 'latest').write_bytes(b'latest')
    invoke('pack', source, *chain, archive_path=next_zip)
    with zipfile.ZipFile(next_zip) as archive:
        assert sorted(archive.namelist()) == ['data/latest', 'index.json']
        manifest = json.loads(archive.read('index.json'))
        assert sorted(x[0] for x in manifest['objects'].values()) == ['base', 'delta', 'previous-1']
    invoke('verify', archive_path=next_zip, ok=False)
    invoke('verify', *chain, archive_path=next_zip)
    replay = root / 'replay'
    invoke('restore', replay, *chain, archive_path=next_zip)
    for path in source.iterdir():
        assert path.read_bytes() == (replay / path.name).read_bytes()
    assert (replay / 'alpha').samefile(replay / 'copy')

    # A later archive can reuse all three earlier releases without repacking.
    last_zip = root / 'last.zip'
    both = [*chain, '--previous', next_zip]
    invoke('pack', source, *both, archive_path=last_zip)
    with zipfile.ZipFile(last_zip) as archive:
        assert archive.namelist() == ['index.json']
    invoke('verify', '--previous', next_zip, *chain, archive_path=last_zip, ok=False)
    invoke('verify', *both, archive_path=next_zip, ok=False)
    saved_delta = delta.read_bytes()
    # An unchanged ZIP payload with a changed ZIP comment must also fail the pin.
    with zipfile.ZipFile(delta, 'a') as archive:
        archive.comment = b'changed'
    invoke('verify', *chain, archive_path=next_zip, ok=False)
    delta.write_bytes(saved_delta)
    invoke('verify', *both, archive_path=last_zip)

    with zipfile.ZipFile(delta) as archive:
        assert sorted(archive.namelist()) == ['data/alpha', 'index.json']
        index = archive.read('index.json')
        payload = archive.read('data/alpha')
    for case in ('escape', 'damaged', 'extra', 'absolute'):
        bad = json.loads(index)
        if case in ('escape', 'absolute'):
            target = '../leak' if case == 'escape' else '/tmp/leak93'
            bad['files'][target] = bad['files']['alpha']
        with zipfile.ZipFile(delta, 'w') as archive:
            archive.writestr('index.json', json.dumps(bad))
            archive.writestr('data/alpha', payload if case != 'damaged' else b'x')
            if case == 'extra':
                archive.writestr('other', b'redundant')
        invoke('verify', ok=False)
    print('Base and chained archive round trips and ten rejection tests passed')
