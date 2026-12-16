import re
from pathlib import Path
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel

from starlette.concurrency import run_in_threadpool

from storage import storage
from core import (CMS_ROLES, LANGS, count_missing_en, db, err, new_id, now_iso, out,
                  require, resolve)

router = APIRouter(prefix='/api/cms', tags=['cms'])
cms_user = require(*CMS_ROLES)

TYPES = {'page', 'destination', 'service', 'package', 'option', 'promotion', 'currency', 'installment',
         'scholarship', 'university', 'testimonial', 'blog_post', 'blog_category', 'faq', 'settings', 'menu', 'workflow'}
SLUGGED = {'page', 'destination', 'blog_post', 'blog_category'}
SOFT_DELETE = {'destination'}
RESERVED = {'admin', 'connexion', 'login', 'inscription', 'register', 'espace-client', 'client-area', 'api'}

IMAGE_EXT = {'jpg', 'jpeg', 'png', 'webp', 'gif', 'ico'}
VIDEO_EXT = {'mp4', 'webm'}
FILE_EXT = {'pdf'}
MIME = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp', 'gif': 'image/gif',
        'ico': 'image/x-icon', 'mp4': 'video/mp4', 'webm': 'video/webm', 'pdf': 'application/pdf'}
LIMITS = {'image': 10 * 1024 * 1024, 'video': 100 * 1024 * 1024, 'file': 20 * 1024 * 1024}


class ItemIn(BaseModel):
    draft: Optional[dict] = None
    order: Optional[int] = None
    archived: Optional[bool] = None
    key: Optional[str] = None


class LangsIn(BaseModel):
    langs: List[str]


class ReorderIn(BaseModel):
    ids: List[str]


class AltIn(BaseModel):
    alt: dict


def check_type(type_: str):
    if type_ not in TYPES:
        err(404, 'unknown_type')


def slugify(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def lang_status(doc):
    pub = doc.get('published') or {}
    st = {}
    for lang in LANGS:
        p = pub.get(lang)
        if p is None:
            st[lang] = 'draft'
        else:
            st[lang] = 'published' if p == resolve(doc.get('draft') or {}, lang) else 'changed'
    return st


def admin_view(doc):
    d = out(doc)
    d['status'] = lang_status(doc)
    d['missing_en'] = count_missing_en(doc.get('draft') or {})
    return d


async def normalise_slugs(type_: str, draft: dict, item_id: Optional[str]):
    if type_ not in SLUGGED or not isinstance(draft.get('slug'), dict):
        return
    slug = draft['slug']
    for lang in LANGS:
        slug[lang] = slugify(slug.get(lang) or '')
        if not slug[lang] and not (type_ == 'page' and draft.get('system_key') == 'home'):
            title = draft.get('title') or draft.get('name') or {}
            slug[lang] = slugify(title.get(lang) or title.get('fr') or '')
        if type_ == 'page' and slug[lang] in RESERVED:
            err(409, 'slug_reserved', lang=lang)
        q = {'type': type_, f'draft.slug.{lang}': slug[lang], 'archived': {'$ne': True}}
        if item_id:
            q['_id'] = {'$ne': item_id}
        if await db.content.find_one(q):
            err(409, 'slug_taken', lang=lang)


@router.get('/{type_}')
async def list_items(type_: str, _=Depends(cms_user)):
    check_type(type_)
    docs = await db.content.find({'type': type_}).sort([('order', 1), ('created_at', 1)]).to_list(2000)
    return [admin_view(d) for d in docs]


@router.post('/{type_}')
async def create_item(type_: str, body: ItemIn, _=Depends(cms_user)):
    check_type(type_)
    draft = body.draft or {}
    await normalise_slugs(type_, draft, None)
    last = await db.content.find_one({'type': type_}, sort=[('order', -1)])
    doc = {'_id': new_id(), 'type': type_, 'key': body.key, 'draft': draft,
           'published': {'fr': None, 'en': None}, 'published_at': {'fr': None, 'en': None},
           'order': body.order if body.order is not None else ((last or {}).get('order', 0) + 1),
           'archived': False, 'created_at': now_iso(), 'updated_at': now_iso()}
    await db.content.insert_one(doc)
    return admin_view(doc)


async def get_doc(type_: str, item_id: str):
    check_type(type_)
    doc = await db.content.find_one({'_id': item_id, 'type': type_})
    if not doc:
        err(404, 'not_found')
    return doc


@router.get('/{type_}/{item_id}')
async def get_item(type_: str, item_id: str, _=Depends(cms_user)):
    return admin_view(await get_doc(type_, item_id))


@router.put('/{type_}/{item_id}')
async def update_item(type_: str, item_id: str, body: ItemIn, _=Depends(cms_user)):
    await get_doc(type_, item_id)
    upd: dict[str, Any] = {'updated_at': now_iso()}
    if body.draft is not None:
        await normalise_slugs(type_, body.draft, item_id)
        upd['draft'] = body.draft
    if body.order is not None:
        upd['order'] = body.order
    if body.archived is not None:
        upd['archived'] = body.archived
    await db.content.update_one({'_id': item_id}, {'$set': upd})
    return admin_view(await get_doc(type_, item_id))


@router.post('/{type_}/{item_id}/publish')
async def publish(type_: str, item_id: str, body: LangsIn, _=Depends(cms_user)):
    doc = await get_doc(type_, item_id)
    upd = {}
    for lang in body.langs:
        if lang in LANGS:
            upd[f'published.{lang}'] = resolve(doc.get('draft') or {}, lang)
            upd[f'published_at.{lang}'] = now_iso()
    if upd:
        await db.content.update_one({'_id': item_id}, {'$set': upd})
    return admin_view(await get_doc(type_, item_id))


@router.post('/{type_}/{item_id}/unpublish')
async def unpublish(type_: str, item_id: str, body: LangsIn, _=Depends(cms_user)):
    await get_doc(type_, item_id)
    upd = {f'published.{lang}': None for lang in body.langs if lang in LANGS}
    if upd:
        await db.content.update_one({'_id': item_id}, {'$set': upd})
    return admin_view(await get_doc(type_, item_id))


@router.post('/{type_}/reorder')
async def reorder(type_: str, body: ReorderIn, _=Depends(cms_user)):
    check_type(type_)
    for i, item_id in enumerate(body.ids):
        await db.content.update_one({'_id': item_id, 'type': type_}, {'$set': {'order': i + 1}})
    return {'ok': True}


@router.delete('/{type_}/{item_id}')
async def delete_item(type_: str, item_id: str, _=Depends(cms_user)):
    doc = await get_doc(type_, item_id)
    if type_ in SOFT_DELETE or doc.get('key') or (doc.get('draft') or {}).get('system_key'):
        await db.content.update_one({'_id': item_id}, {'$set': {'archived': True}})
        return {'ok': True, 'archived': True}
    await db.content.delete_one({'_id': item_id})
    return {'ok': True, 'archived': False}


# ---------- media library ----------
media_router = APIRouter(prefix='/api/cms-media', tags=['media'])


def media_kind(ext: str):
    if ext in IMAGE_EXT:
        return 'image'
    if ext in VIDEO_EXT:
        return 'video'
    if ext in FILE_EXT:
        return 'file'
    return None


async def save_upload(file: UploadFile, original_name: str):
    ext = Path(original_name).suffix.lower().lstrip('.')
    kind = media_kind(ext)
    if not kind:
        err(400, 'file_type_not_allowed')
    filename = f'{new_id()}.{ext}'
    buf = bytearray()
    while chunk := await file.read(1024 * 1024):
        buf.extend(chunk)
        if len(buf) > LIMITS[kind]:
            err(413, 'file_too_large', kind=kind, max_mb=LIMITS[kind] // (1024 * 1024))
    size = len(buf)
    key = f'public/{filename}'
    try:
        await run_in_threadpool(storage.put, key, bytes(buf), MIME.get(ext, 'application/octet-stream'))
    except Exception:  # storage provider errors are reported to the client as a clean code
        err(502, 'storage_error')
    doc = {'_id': new_id(), 'filename': filename, 'storage_key': key, 'visibility': 'public',
           'original_name': original_name, 'kind': kind, 'mime': MIME.get(ext, 'application/octet-stream'), 'size': size, 'alt': {'fr': '', 'en': ''},
           'url': f'/api/media/{filename}', 'created_at': now_iso()}
    await db.media.insert_one(doc)
    return out(doc)


public_media_router = APIRouter(tags=['media'])


@public_media_router.get('/api/media/{filename}')
async def serve_media(filename: str):
    doc = await db.media.find_one({'filename': filename, 'visibility': 'public'})
    if not doc:
        err(404, 'not_found')
    headers = {'Cache-Control': 'public, max-age=86400'}
    local = storage.local_file(doc['storage_key'])
    if local:
        return FileResponse(local, media_type=doc['mime'], headers=headers)
    try:
        data, _ = await run_in_threadpool(storage.get, doc['storage_key'])
    except Exception:  # storage provider errors
        err(502, 'storage_error')
    return Response(content=data, media_type=doc['mime'], headers=headers)


@media_router.get('')
async def list_media(q: str = '', kind: str = '', _=Depends(cms_user)):
    query: dict[str, Any] = {}
    if q:
        rx = {'$regex': re.escape(q), '$options': 'i'}
        query['$or'] = [{'original_name': rx}, {'alt.fr': rx}, {'alt.en': rx}]
    if kind:
        query['kind'] = kind
    docs = await db.media.find(query).sort('created_at', -1).to_list(1000)
    return [out(d) for d in docs]


@media_router.post('')
async def upload_media(file: UploadFile = File(...), _=Depends(cms_user)):
    return await save_upload(file, file.filename or 'file')


@media_router.put('/{media_id}')
async def update_media(media_id: str, body: AltIn, _=Depends(cms_user)):
    await db.media.update_one({'_id': media_id}, {'$set': {'alt': {'fr': body.alt.get('fr', ''), 'en': body.alt.get('en', '')}}})
    return out(await db.media.find_one({'_id': media_id}))


@media_router.delete('/{media_id}')
async def delete_media(media_id: str, _=Depends(cms_user)):
    doc = await db.media.find_one({'_id': media_id})
    if not doc:
        err(404, 'not_found')
    import json
    used = [d for d in await db.content.find({}, {'type': 1, 'key': 1, 'draft': 1, 'published': 1}).to_list(5000)
            if doc['url'] in json.dumps([d.get('draft'), d.get('published')], ensure_ascii=False)]
    if used:
        names = [str((d.get('draft') or {}).get('title') or (d.get('draft') or {}).get('name') or d.get('key') or d['type']) for d in used]
        err(409, 'media_in_use', count=len(used), items=', '.join(n if not n.startswith('{') else d['type'] for n, d in zip(names, used))[:200])
    await run_in_threadpool(storage.delete, doc['storage_key'])
    await db.media.delete_one({'_id': media_id})
    return {'ok': True}
