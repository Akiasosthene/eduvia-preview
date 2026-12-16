import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import bcrypt  # noqa: E402
import jwt  # noqa: E402
from fastapi import Depends, HTTPException, Request  # noqa: E402
from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
JWT_SECRET = os.environ['JWT_SECRET']
PROXY_HOPS = int(os.environ['PROXY_HOPS'])
GOOGLE_AUTH_ENABLED = os.environ.get('GOOGLE_AUTH_ENABLED', 'false').lower() == 'true'

LANGS = ('fr', 'en')
CMS_ROLES = ('admin', 'editor')
ROLES = ('admin', 'editor', 'consultant', 'client')
EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$')
PHONE_RE = re.compile(r'^\+?[0-9 ().-]{8,20}$')


def now():
    return datetime.now(timezone.utc)


def now_iso():
    return now().isoformat()


def new_id():
    return uuid.uuid4().hex


def err(status: int, code: str, **extra):
    raise HTTPException(status_code=status, detail={'code': code, **extra})


def out(doc, exclude=()):
    """Mongo doc -> JSON-safe dict with id instead of _id."""
    if doc is None:
        return None
    d = {k: v for k, v in doc.items() if k != '_id' and k not in exclude}
    d['id'] = str(doc['_id'])
    return d


# ---------- i18n values ----------
def is_i18n(v):
    return isinstance(v, dict) and bool(v) and set(v.keys()) <= set(LANGS) and 'fr' in v


def _empty(v):
    return v is None or v == '' or v == []


def resolve(v, lang):
    if is_i18n(v):
        val = v.get(lang)
        return v.get('fr') if _empty(val) else val
    if isinstance(v, dict):
        return {k: resolve(x, lang) for k, x in v.items()}
    if isinstance(v, list):
        return [resolve(x, lang) for x in v]
    return v


def count_missing_en(v):
    if is_i18n(v):
        return 1 if not _empty(v.get('fr')) and _empty(v.get('en')) else 0
    if isinstance(v, dict):
        return sum(count_missing_en(x) for x in v.values())
    if isinstance(v, list):
        return sum(count_missing_en(x) for x in v)
    return 0


def view(doc, lang, preview=False):
    """Public representation of a CMS item in a language (None if not visible)."""
    if preview:
        data = resolve(doc.get('draft') or {}, lang)
    else:
        pub = doc.get('published') or {}
        data = pub.get(lang) or (pub.get('fr') if lang == 'en' else None)
        if data is None:
            return None
    return {**data, 'id': doc['_id'], 'key': doc.get('key'), 'order': doc.get('order', 0)}


async def public_items(type_, lang, preview=False, query=None):
    q = {'type': type_, 'archived': {'$ne': True}, **(query or {})}
    docs = await db.content.find(q).sort([('order', 1), ('created_at', 1)]).to_list(2000)
    return [v for v in (view(d, lang, preview) for d in docs) if v is not None]


# ---------- auth ----------
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def check_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except ValueError:
        return False


def make_token(user) -> str:
    exp = int(now().timestamp()) + 7 * 24 * 3600
    return jwt.encode({'sub': user['_id'], 'role': user['role'], 'exp': exp}, JWT_SECRET, algorithm='HS256')


def public_user(u):
    return out(u, exclude=('password_hash', 'failed_attempts', 'locked_until'))


async def optional_user(request: Request):
    h = request.headers.get('authorization', '')
    if not h.lower().startswith('bearer '):
        return None
    try:
        payload = jwt.decode(h[7:], JWT_SECRET, algorithms=['HS256'])
    except jwt.PyJWTError:
        return None
    return await db.users.find_one({'_id': payload['sub'], 'active': True})


def require(*roles):
    async def dep(user=Depends(optional_user)):
        if not user:
            err(401, 'not_authenticated')
        if roles and user['role'] not in roles:
            err(403, 'forbidden')
        return user
    return dep


async def preview_mode(preview: str = '', user=Depends(optional_user)) -> bool:
    return preview.lower() in ('1', 'true') and bool(user) and user['role'] in CMS_ROLES


def client_ip(request: Request) -> str:
    # Trust only the hops appended by our own proxies (PROXY_HOPS from the right); left-most entries are client-controlled.
    hops = [h.strip() for h in (request.headers.get('x-forwarded-for') or '').split(',') if h.strip()]
    if hops and PROXY_HOPS > 0:
        return hops[-min(PROXY_HOPS, len(hops))]
    return request.client.host if request.client else 'unknown'


async def next_ref(prefix: str) -> str:
    year = now().year
    c = await db.counters.find_one_and_update(
        {'_id': f'{prefix}-{year}'}, {'$inc': {'seq': 1}}, upsert=True, return_document=True)
    return f'EDV-{prefix}-{year}-{c["seq"]:04d}'


def mediaurl_abs(u: str, base: str) -> str:
    return u if u.startswith('http') else base + u
