import asyncio
import logging
from contextlib import suppress

from fastapi import FastAPI
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

import os
from core import client, db
from admin_routes import router as admin_router
from auth_routes import router as auth_router
from cms import media_router, public_media_router, router as cms_router
from public import router as public_router, seo_router
from seed import ensure_phase2, ensure_seed_media, seed_if_empty
from portal import files as files_router, router as portal_router, staff as staff_router
from seo import router as render_router

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    'users': [IndexModel([('email', ASCENDING)], name='email', unique=True)],
    'content': [IndexModel([('type', ASCENDING), ('order', ASCENDING)], name='type_order'),
                IndexModel([('type', ASCENDING), ('key', ASCENDING)], name='type_key')],
    'bookings': [IndexModel([('slot', ASCENDING)], name='slot_unique', unique=True,
                            partialFilterExpression={'status': 'confirmed'})],
    'leads': [IndexModel([('created_at', DESCENDING)], name='created_desc'), IndexModel([('source', ASCENDING)], name='source')],
    'quotes': [IndexModel([('ref', ASCENDING)], name='ref', unique=True)],
    'emails': [IndexModel([('created_at', DESCENDING)], name='created_desc')],
    'applications': [IndexModel([('user_id', ASCENDING)], name='user'), IndexModel([('consultant_id', ASCENDING)], name='consultant')],
    'documents': [IndexModel([('application_id', ASCENDING), ('item_key', ASCENDING), ('version', ASCENDING)], name='app_item')],
    'app_messages': [IndexModel([('application_id', ASCENDING), ('created_at', ASCENDING)], name='app_created')],
    'notifications': [IndexModel([('user_id', ASCENDING), ('created_at', DESCENDING)], name='user_created')],
    'invoices': [IndexModel([('ref', ASCENDING)], name='ref', unique=True)],
    'password_resets': [IndexModel([('expires_at', ASCENDING)], name='expires')],
    'media': [IndexModel([('created_at', DESCENDING)], name='created_desc'), IndexModel([('filename', ASCENDING)], name='filename')],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index
                logger.error('ensure_indexes(%s.%s): %s', collection, model.document['name'], exc)


app = FastAPI(title='Eduvia API', version='1.0.0', openapi_url='/api/openapi.json', docs_url='/api/docs', redoc_url=None)


@app.get('/api/health')
async def health():
    return {'ok': True}


for r in (auth_router, cms_router, media_router, public_media_router, public_router, seo_router, admin_router, portal_router, staff_router, files_router, render_router):
    app.include_router(r)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ['CORS_ORIGINS'].split(','),
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.on_event('startup')
async def startup():
    await ensure_indexes()
    await seed_if_empty()
    await ensure_seed_media()
    await ensure_phase2()


@app.on_event('shutdown')
async def shutdown():
    with suppress(asyncio.CancelledError):
        client.close()
