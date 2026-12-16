from fastapi import APIRouter, Depends

from core import ROLES, db, err, out, public_user, require

router = APIRouter(prefix='/api/admin', tags=['admin'])
admin_only = require('admin')
COLLECTIONS = {'leads': 'leads', 'quotes': 'quotes', 'bookings': 'bookings', 'emails': 'emails', 'messages': 'messages'}


@router.get('/stats')
async def stats(_=Depends(admin_only)):
    return {name: await db[c].count_documents({}) for name, c in COLLECTIONS.items()} | {
        'users': await db.users.count_documents({}),
        'queued_emails': await db.emails.count_documents({'status': 'queued'}),
    }


@router.get('/users')
async def users(_=Depends(admin_only)):
    return [public_user(u) for u in await db.users.find({}).sort('created_at', 1).to_list(1000)]


@router.get('/records/{name}')
async def records(name: str, page: int = 1, per_page: int = 50, source: str = '', _=Depends(admin_only)):
    if name not in COLLECTIONS:
        err(404, 'unknown_collection')
    q = {'source': source} if source and name == 'leads' else {}
    per_page = max(1, min(per_page, 200))
    total = await db[COLLECTIONS[name]].count_documents(q)
    docs = await db[COLLECTIONS[name]].find(q).sort('created_at', -1).skip((max(page, 1) - 1) * per_page).limit(per_page).to_list(per_page)
    return {'items': [out(d) for d in docs], 'total': total, 'page': page}


__all__ = ['router', 'ROLES']
