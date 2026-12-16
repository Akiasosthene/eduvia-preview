import hashlib
import secrets
from datetime import timedelta

import httpx
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from core import (EMAIL_RE, GOOGLE_AUTH_ENABLED, LANGS, db, err, hash_pw, make_token, new_id, now,
                  now_iso, public_user, require, check_pw)
from emails import queue_email

router = APIRouter(prefix='/api/auth', tags=['auth'])
MAX_FAILS = 5
LOCK_MINUTES = 15


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str
    phone: str = ''
    lang: str = 'fr'
    profile_type: str = 'student'
    registration_type: str = 'university'


class LoginIn(BaseModel):
    email: str
    password: str


class GoogleIn(BaseModel):
    session_id: str


class MeIn(BaseModel):
    lang: str


def auth_response(user):
    return {'token': make_token(user), 'user': public_user(user)}


@router.get('/config')
async def auth_config():
    return {'google_enabled': GOOGLE_AUTH_ENABLED}


@router.post('/register')
async def register(body: RegisterIn):
    email = body.email.strip().lower()
    errors = {}
    if not body.name.strip():
        errors['name'] = 'required'
    if not EMAIL_RE.match(email):
        errors['email'] = 'invalid_email'
    if len(body.password) < 8:
        errors['password'] = 'password_too_short'
    if body.profile_type not in ('student', 'worker', 'pr'):
        errors['profile_type'] = 'required'
    if errors:
        err(422, 'validation', fields=errors)
    if await db.users.find_one({'email': email}):
        err(409, 'email_taken')
    user = {'_id': new_id(), 'email': email, 'name': body.name.strip(), 'phone': body.phone.strip(),
            'password_hash': hash_pw(body.password), 'role': 'client', 'active': True,
            'lang': body.lang if body.lang in LANGS else 'fr', 'profile_type': body.profile_type,
            'registration_type': body.registration_type if body.profile_type == 'student' else None,
            'auth_provider': 'password', 'failed_attempts': 0, 'locked_until': None, 'created_at': now_iso()}
    await db.users.insert_one(user)
    for col in ('quotes', 'bookings'):
        await db[col].update_many({'email': email, 'user_id': {'$exists': False}}, {'$set': {'user_id': user['_id']}})
    await queue_email(email, user['lang'], 'welcome', {'name': user['name']})
    return auth_response(user)


@router.post('/login')
async def login(body: LoginIn):
    email = body.email.strip().lower()
    user = await db.users.find_one({'email': email, 'active': True})
    if not user:
        err(401, 'invalid_credentials')
    locked = user.get('locked_until')
    if locked and locked > now_iso():
        err(423, 'account_locked', until=locked)
    if not user.get('password_hash') or not check_pw(body.password, user['password_hash']):
        fails = user.get('failed_attempts', 0) + 1
        upd = {'failed_attempts': fails}
        if fails >= MAX_FAILS:
            upd = {'failed_attempts': 0, 'locked_until': (now() + timedelta(minutes=LOCK_MINUTES)).isoformat()}
        await db.users.update_one({'_id': user['_id']}, {'$set': upd})
        if fails >= MAX_FAILS:
            err(423, 'account_locked', until=upd['locked_until'])
        err(401, 'invalid_credentials')
    await db.users.update_one({'_id': user['_id']}, {'$set': {'failed_attempts': 0, 'locked_until': None, 'last_login': now_iso()}})
    return auth_response(user)


@router.post('/google')
async def google_session(body: GoogleIn):
    if not GOOGLE_AUTH_ENABLED:
        err(404, 'google_disabled')
    async with httpx.AsyncClient(timeout=15) as http:
        r = await http.get('https://api.emergent.sh/auth/v1/env/oauth/session-data',
                           headers={'X-Session-ID': body.session_id})
    if r.status_code != 200:
        err(401, 'invalid_session')
    data = r.json()
    email = (data.get('email') or '').lower()
    user = await db.users.find_one({'email': email})
    if user and not user.get('active', True):
        err(403, 'forbidden')
    if not user:
        user = {'_id': new_id(), 'email': email, 'name': data.get('name') or email, 'phone': '',
                'password_hash': None, 'role': 'client', 'active': True, 'lang': 'fr', 'profile_type': 'student',
                'registration_type': None, 'auth_provider': 'google', 'picture': data.get('picture'),
                'failed_attempts': 0, 'locked_until': None, 'created_at': now_iso()}
        await db.users.insert_one(user)
    return auth_response(user)


class ForgotIn(BaseModel):
    email: str
    lang: str = 'fr'


class ResetIn(BaseModel):
    token: str
    password: str


@router.post('/forgot')
async def forgot(body: ForgotIn, request: Request):
    user = await db.users.find_one({'email': body.email.strip().lower(), 'active': True})
    if user:
        token = secrets.token_urlsafe(32)
        await db.password_resets.insert_one({'_id': hashlib.sha256(token.encode()).hexdigest(), 'user_id': user['_id'], 'used': False,
                                             'expires_at': (now() + timedelta(hours=1)).isoformat(), 'created_at': now_iso()})
        lang = body.lang if body.lang in LANGS else user.get('lang', 'fr')
        base = request.headers.get('x-forwarded-proto', 'https') + '://' + request.headers.get('x-forwarded-host', request.headers.get('host', ''))
        slug = 'reinitialiser-mot-de-passe' if lang == 'fr' else 'reset-password'
        await queue_email(user['email'], lang, 'reset', {'name': user['name'], 'link': f'{base}/{lang}/{slug}?token={token}'})
    return {'ok': True}


@router.post('/reset')
async def reset(body: ResetIn):
    rec = await db.password_resets.find_one({'_id': hashlib.sha256(body.token.encode()).hexdigest()})
    if not rec or rec['used'] or rec['expires_at'] < now_iso():
        err(400, 'reset_invalid')
    if len(body.password) < 8:
        err(422, 'validation', fields={'password': 'password_too_short'})
    res = await db.password_resets.update_one({'_id': rec['_id'], 'used': False}, {'$set': {'used': True}})
    if not res.modified_count:
        err(400, 'reset_invalid')
    await db.users.update_one({'_id': rec['user_id']}, {'$set': {'password_hash': hash_pw(body.password), 'failed_attempts': 0, 'locked_until': None}})
    return {'ok': True}


@router.get('/me')
async def me(user=Depends(require())):
    return public_user(user)


@router.patch('/me')
async def update_me(body: MeIn, user=Depends(require())):
    if body.lang in LANGS:
        await db.users.update_one({'_id': user['_id']}, {'$set': {'lang': body.lang}})
    return public_user(await db.users.find_one({'_id': user['_id']}))
