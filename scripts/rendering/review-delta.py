"""Pack and verify a round of captures, reusing byte-identical prior evidence.

The base is an ordinary PetitMaker data ZIP. For chained releases, supply
--previous once per earlier delta, oldest first. No network or external libraries.
Use a new destination directory when restoring. Members are never extracted
under a name supplied by a ZIP without checking the path and digest first.
"""
from contextlib import ExitStack, contextmanager
from hashlib import sha256
from pathlib import Path, PurePosixPath
import argparse
import json
import os
import zipfile


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(part)
    return h.hexdigest()


def location(name):
    p = PurePosixPath(name)
    if (p.is_absolute() or '..' in p.parts or not p.parts or
            p.as_posix() != name or '\\' in name or ':' in name):
        raise ValueError(f'Unsafe path {name!r}')
    return p


def read_index(current, pins):
    index = json.loads(current.read('index.json'))
    if index['base'] != pins['base'] or index.get('previous', []) != pins.get('previous', []):
        raise ValueError('Incorrect base or prior delta sequence')
    files, entries = index['files'], index['objects']
    if not files or set(files.values()) != set(entries):
        raise ValueError('Invalid object list')
    for name in files:
        location(name)
    expected = {'index.json'} | {name for origin, name in entries.values() if origin == 'delta'}
    if sorted(expected) != sorted(current.namelist()):
        raise ValueError('Extra, duplicate or missing entries')
    for origin, name in entries.values():
        location(name)
        prefix = 'artifacts/visual-regression/' if origin == 'base' else 'data/'
        if not name.startswith(prefix):
            raise ValueError(f'Invalid evidence member {name!r}')
    return index


@contextmanager
def open_bases(base, previous):
    # Complete SHA-256 pins bind the order. Read the old ZIPs in place, never
    # unpack old directory trees or point at a previous round's intermediate files.
    with ExitStack() as stack:
        pins = {'base': digest(base)}
        archives = {'base': stack.enter_context(zipfile.ZipFile(base))}
        for i, path in enumerate(previous, 1):
            archive = stack.enter_context(zipfile.ZipFile(path))
            read_index(archive, pins)
            archives[f'previous-{i}'] = archive
            pins.setdefault('previous', []).append(digest(path))
        yield archives, pins


def pack(base, delta, source, previous=()):
    # The input tree contains just the public audit documents and test renders.
    # Never recurse into the repository, user attachments or the whole archive.
    files = {}
    objects = {}
    with open_bases(base, previous) as (archives, pins):
        for origin, archive in archives.items():
            prefix = 'artifacts/visual-regression/' if origin == 'base' else 'data/'
            for item in archive.infolist():
                if item.filename.startswith(prefix) and not item.is_dir():
                    h = sha256(archive.read(item)).hexdigest()
                    objects.setdefault(h, [origin, item.filename])
    with zipfile.ZipFile(delta, 'x', zipfile.ZIP_DEFLATED, compresslevel=6) as out:
        for path in sorted(source.rglob('*')):
            if path.is_symlink():
                raise ValueError(f'Unexpected link {path}')
            if not path.is_file():
                continue
            name = str(location(path.relative_to(source).as_posix()))
            h = digest(path)
            files[name] = h
            if h not in objects:
                entry = 'data/' + name
                out.write(path, entry)
                objects[h] = ['delta', entry]
        manifest = dict(**pins, files=files,
                        objects={h: objects[h] for h in sorted(set(files.values()))})
        if not files:
            raise ValueError('No evidence to pack')
        out.writestr('index.json', json.dumps(manifest, sort_keys=True, indent=1))


def verify(base, delta, dest=None, previous=()):
    with open_bases(base, previous) as (archives, pins), zipfile.ZipFile(delta) as current:
        index = read_index(current, pins)
        entries, files = index['objects'], index['files']
        archives['delta'] = current
        if dest:
            dest.mkdir(parents=True, exist_ok=False)
        seen = {}
        for name, h in files.items():
            member = location(name)
            if h not in seen:
                origin, entry = entries[h]
                archive = archives[origin]
                data = archive.read(entry)
                if sha256(data).hexdigest() != h:
                    raise ValueError(f'Corrupt {entry}')
            if dest:
                path = dest / member
                path.parent.mkdir(parents=True, exist_ok=True)
                if h in seen:
                    os.link(seen[h], path)
                else:
                    with path.open('xb') as stream:
                        stream.write(data)
                    seen[h] = path
            else:
                seen[h] = True
        print(len(files), 'paths verified,', len(entries), 'unique objects,',
              sum(x[0] != 'delta' for x in entries.values()), 'reused from base archives')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=['pack', 'verify', 'restore'])
    parser.add_argument('base', type=Path)
    parser.add_argument('delta', type=Path)
    parser.add_argument('tree', type=Path, nargs='?')
    parser.add_argument('--previous', type=Path, action='append', default=[],
                        help='Earlier delta ZIP, repeat in chronological order')
    args = parser.parse_args()
    if bool(args.tree) != (args.operation != 'verify'):
        parser.error('pack and restore require a tree, verify does not take a tree')
    if args.operation == 'pack':
        pack(args.base, args.delta, args.tree, args.previous)
    verify(args.base, args.delta, args.tree if args.operation == 'restore' else None, args.previous)
