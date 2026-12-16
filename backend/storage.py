"""Storage abstraction: STORAGE_BACKEND=local (disk volume, VPS/Docker) or emergent (Emergent object storage).

Paths are relative keys like "public/<uuid>.jpg" (CMS media) or "private/<owner>/<uuid>.pdf" (Phase 2 documents).
Nothing is ever served directly: routes look up the DB record, check access, then call get()/local_file().
"""
import os
from pathlib import Path

import requests

BACKEND = os.environ['STORAGE_BACKEND']
APP_NAME = 'eduvia'


class LocalStorage:
    def __init__(self, root: str):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        p = (self.root / key).resolve()
        if self.root not in p.parents:
            raise ValueError('invalid storage key')
        return p

    def put(self, key: str, data: bytes, content_type: str) -> str:
        p = self._path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
        return key

    def get(self, key: str):
        return self._path(key).read_bytes(), None

    def local_file(self, key: str):
        p = self._path(key)
        return p if p.is_file() else None

    def delete(self, key: str):
        self._path(key).unlink(missing_ok=True)


class EmergentStorage:
    def __init__(self):
        base = (os.environ.get('INTEGRATION_PROXY_URL') or '').strip() or 'https://integrations.emergentagent.com'
        self.url = base.rstrip('/') + '/objstore/api/v1/storage'

    def _headers(self, extra=None):
        key = os.environ.get('EMERGENT_STORAGE_KEY')
        if not key:
            raise RuntimeError('EMERGENT_STORAGE_KEY is not set')
        return {'X-Storage-Key': key, **(extra or {})}

    def put(self, key: str, data: bytes, content_type: str) -> str:
        r = requests.put(f'{self.url}/objects/{APP_NAME}/{key}', headers=self._headers({'Content-Type': content_type}),
                         data=data, timeout=120)
        r.raise_for_status()
        return key

    def get(self, key: str):
        r = requests.get(f'{self.url}/objects/{APP_NAME}/{key}', headers=self._headers(), timeout=60)
        r.raise_for_status()
        return r.content, r.headers.get('Content-Type')

    def local_file(self, key: str):
        return None

    def delete(self, key: str):
        return None  # no delete API: the DB record is removed / soft-deleted instead


storage = LocalStorage(os.environ['MEDIA_DIR']) if BACKEND == 'local' else EmergentStorage()
