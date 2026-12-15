#!/usr/bin/env python3
"""Read-only V2 manifest and image reference checks; run from repo root."""
import json
from pathlib import Path
root=Path(__file__).resolve().parent.parent
items=json.loads((root/'gallery.json').read_text())
meta=json.loads((root/'v2/metadata.json').read_text())
ids=[a['id'] for a in items]
assert len(ids)==len(set(ids)), 'Duplicate artwork ID'
assert isinstance(meta,dict), 'Metadata must be an object'
for a in items:
    p=(root/a['src']).resolve()
    assert p.is_relative_to(root/'images') and p.is_file(), f"Missing or invalid image: {a['src']}"
    assert a['title'], 'Missing title'
for id,m in meta.items():
    assert id in ids, f'Unknown metadata ID: {id}'
    assert isinstance(m,dict)
    assert m.get('availability','') in ('','available','reserved','sold','private')
    for key in ('thumbnail','mediumImage'):
        if key in m:
            p=(root/m[key]).resolve()
            assert p.is_relative_to(root/'images') and p.is_file(), f'Missing {key}: {id}'
print(f'Validated {len(items)} artworks and {len(meta)} metadata entries')
