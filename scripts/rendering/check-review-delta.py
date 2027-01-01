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

    def invoke(operation, *paths, ok=True):
        result = subprocess.run([sys.executable, script, operation, base, delta, *paths], capture_output=True)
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
    print('Archive round trip and six rejection tests passed')
