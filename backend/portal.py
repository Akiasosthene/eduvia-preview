"""Phase 2: client portal, minimal staff actions, private files, PDFs."""
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from core import LANGS, db, err, new_id, next_ref, now, now_iso, public_user, require, view
from emails import queue_email
from pdf import build_pdf
from public import BookingIn, TZ, create_booking, settings_map
from storage import storage

router = APIRouter(prefix='/api/portal', tags=['portal'])
staff = APIRouter(prefix='/api/staff', tags=['staff'])
files = APIRouter(prefix='/api/files', tags=['files'])
client_only = require('client')
staff_only = require('admin', 'consultant')
any_user = require()

DOC_EXT = {'pdf': 'application/pdf', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png',
           'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}
DOC_MAX = 15 * 1024 * 1024
PROFILE_FIELDS = ('first_name', 'last_name', 'birth_date', 'nationality', 'residence_country', 'phone', 'whatsapp',
                  'education_level', 'occupation', 'lang')
NOTIF = {
    'submitted': ('Demande soumise', 'Application submitted', 'Votre demande {ref} a bien été soumise.', 'Your application {ref} has been submitted.'),
    'stage': ('Étape mise à jour', 'Stage updated', 'Votre demande {ref} est passée à l’étape « {stage} ».', 'Your application {ref} moved to the “{stage}” stage.'),
    'doc_approved': ('Document validé', 'Document approved', 'Le document « {doc} » a été validé.', 'The document “{doc}” has been approved.'),
    'doc_rejected': ('Document refusé', 'Document rejected', 'Le document « {doc} » a été refusé : {reason}', 'The document “{doc}” was rejected: {reason}'),
    'message': ('Nouveau message', 'New message', 'Vous avez reçu un nouveau message concernant {ref}.', 'You have a new message about {ref}.'),
    'appointment': ('Rendez-vous confirmé', 'Appointment confirmed', 'Rendez-vous le {when} (GMT).', 'Appointment on {when} (GMT).'),
    'appointment_cancelled': ('Rendez-vous annulé', 'Appointment cancelled', 'Votre rendez-vous du {when} est annulé.', 'Your appointment on {when} is cancelled.'),
    'quote': ('Nouveau devis', 'New quote', 'Un devis {ref} vous a été envoyé.', 'A quote {ref} has been sent to you.'),
    'invoice': ('Facture émise', 'Invoice issued', 'La facture {ref} a été émise.', 'Invoice {ref} has been issued.'),
    'payment': ('Paiement enregistré', 'Payment recorded', 'Un paiement de {amount} a été enregistré sur la facture {ref}.', 'A payment of {amount} was recorded on invoice {ref}.'),
    'reopened': ('Demande rouverte', 'Application reopened', 'Votre demande {ref} a été rouverte pour modification.', 'Your application {ref} was reopened for editing.'),
}


def fmt_xof(n):
    return f'{int(n or 0):,}'.replace(',', ' ') + ' FCFA'


async def notify(user_id, kind, link='', **ctx):
    u = await db.users.find_one({'_id': user_id})
    if not u:
        return
    lang = u.get('lang') if u.get('lang') in LANGS else 'fr'
    tfr, ten, xfr, xen = NOTIF[kind]
    title, text = (tfr, xfr) if lang == 'fr' else (ten, xen)
    text = text.format(**ctx)
    await db.notifications.insert_one({'_id': new_id(), 'user_id': user_id, 'kind': kind, 'lang': lang, 'title': title,
                                       'text': text, 'link': link, 'read': False, 'created_at': now_iso()})
    await queue_email(u['email'], lang, 'notification', {'name': u.get('name', ''), 'title': title, 'text': text})


async def event(app_id, kind, **data):
    await db.app_events.insert_one({'_id': new_id(), 'application_id': app_id, 'kind': kind, 'data': data, 'created_at': now_iso()})


async def load_app(app_id, user):
    app = await db.applications.find_one({'_id': app_id})
    if not app or (user['role'] == 'client' and app['user_id'] != user['_id']):
        err(404, 'not_found')
    if user['role'] == 'editor' or (user['role'] == 'consultant' and app.get('consultant_id') != user['_id']):
        err(403, 'forbidden')
    return app


def wf_of(app, lang):
    return app['workflow'].get(lang) or app['workflow']['fr']


async def detail(app, lang, staff_view=False):
    wf = wf_of(app, lang)
    docs = await db.documents.find({'application_id': app['_id']}).sort('version', 1).to_list(1000)
    checklist = []
    for d in wf.get('documents', []):
        vs = [x for x in docs if x['item_key'] == d['key']]
        last = vs[-1] if vs else None
        checklist.append({**d, 'status': last['status'] if last else 'missing', 'reason': last.get('reason') if last else None,
                          'versions': [{k: x.get(k) for k in ('version', 'original_name', 'status', 'reason', 'created_at', 'size')} | {'id': x['_id']} for x in vs]})
    stages = [s['name'] for s in wf.get('stages', [])]
    events = await db.app_events.find({'application_id': app['_id']}).sort('created_at', -1).to_list(500)
    cons = await db.users.find_one({'_id': app.get('consultant_id')}) if app.get('consultant_id') else None
    out = {'id': app['_id'], 'ref': app.get('ref'), 'status': app['status'], 'stage_index': app['stage_index'], 'stages': stages,
           'progress': round(app['stage_index'] / max(len(stages) - 1, 1) * 100), 'workflow_name': wf.get('name'),
           'authorized_notice': wf.get('authorized_notice', False), 'profile_type': wf.get('profile_type'),
           'destination_name': (app.get('destination_name') or {}).get(lang), 'package_name': (app.get('package_name') or {}).get(lang),
           'form_fields': wf.get('form_fields', []), 'fields': app.get('fields', {}), 'checklist': checklist,
           'timeline': [{'kind': e['kind'], 'data': e['data'], 'created_at': e['created_at']} for e in events],
           'consultant': cons and cons['name'], 'created_at': app['created_at'], 'submitted_at': app.get('submitted_at'),
           'editable': app['status'] in ('draft', 'reopened')}
    if staff_view:
        owner = await db.users.find_one({'_id': app['user_id']})
        out['client'] = public_user(owner) if owner else None
    return out


def lang_of_user(u, fallback='fr'):
    return u.get('lang') if u.get('lang') in LANGS else fallback


# ---------------- profile & dashboard ----------------
class ProfileIn(BaseModel):
    first_name: str = ''
    last_name: str = ''
    birth_date: str = ''
    nationality: str = ''
    residence_country: str = ''
    phone: str = ''
    whatsapp: str = ''
    education_level: str = ''
    occupation: str = ''
    lang: str = 'fr'


@router.get('/profile')
async def get_profile(user=Depends(client_only)):
    return public_user(user)


@router.put('/profile')
async def put_profile(body: ProfileIn, user=Depends(client_only)):
    upd = {k: getattr(body, k).strip() for k in PROFILE_FIELDS}
    upd['lang'] = body.lang if body.lang in LANGS else 'fr'
    if upd['first_name'] or upd['last_name']:
        upd['name'] = f"{upd['first_name']} {upd['last_name']}".strip()
    await db.users.update_one({'_id': user['_id']}, {'$set': upd})
    return public_user(await db.users.find_one({'_id': user['_id']}))


def invoice_view(inv):
    paid = sum(p['amount'] for p in inv.get('payments', []))
    left, sched = paid, []
    for s in inv['installments']:
        p = min(left, s['amount'])
        left -= p
        sched.append({**s, 'paid': p, 'remaining': s['amount'] - p})
    status = 'paid' if paid >= inv['total'] else 'partial' if paid > 0 else 'unpaid'
    return {'id': inv['_id'], 'ref': inv['ref'], 'total': inv['total'], 'paid': paid, 'remaining': inv['total'] - paid,
            'status': status, 'installments': sched, 'payments': inv.get('payments', []), 'quote_ref': inv.get('quote_ref'),
            'application_id': inv.get('application_id'), 'created_at': inv['created_at'], 'user_id': inv['user_id']}


def quote_status(q):
    st = {'quote_requested': 'requested', 'quoted': 'sent', 'sent': 'sent', 'accepted': 'accepted'}.get(q['status'], q['status'])
    if st == 'sent' and q.get('valid_until') and q['valid_until'] < now().astimezone(TZ).date().isoformat():
        return 'expired'
    return st


def quote_view(q, lang):
    desc = q.get('description') or {}
    return {'id': q['_id'], 'ref': q['ref'], 'status': quote_status(q), 'total': q.get('total'), 'created_at': q['created_at'],
            'destination_name': q.get('destination_name'), 'description': desc.get(lang) or desc.get('fr') if isinstance(desc, dict) else desc,
            'valid_until': q.get('valid_until'), 'installments': q.get('installments') or ((q.get('calculation') or {}).get('installment') or {}).get('count') or 1}


@router.get('/dashboard')
async def dashboard(user=Depends(client_only)):
    lang = lang_of_user(user)
    apps = await db.applications.find({'user_id': user['_id']}).sort('created_at', -1).to_list(100)
    summaries = []
    for a in apps:
        d = await detail(a, lang)
        missing = [c['name'] for c in d['checklist'] if c['mandatory'] and c['status'] in ('missing', 'rejected')]
        summaries.append({k: d[k] for k in ('id', 'ref', 'status', 'stage_index', 'stages', 'progress', 'destination_name', 'workflow_name', 'package_name')}
                         | {'next_actions': missing, 'current_stage': d['stages'][d['stage_index']] if d['stages'] else ''})
    appts = await db.bookings.find({'user_id': user['_id'], 'status': 'confirmed', 'slot': {'$gte': now_iso()[:19]}}).sort('slot', 1).to_list(20)
    invs = [invoice_view(i) for i in await db.invoices.find({'user_id': user['_id']}).to_list(100)]
    unread_msgs = await db.app_messages.count_documents({'application_id': {'$in': [a['_id'] for a in apps]}, 'sender_id': {'$ne': user['_id']}, 'read': False})
    return {'applications': summaries, 'appointments': [{'id': b['_id'], 'ref': b['ref'], 'slot': b['slot'], 'channel': b['channel']} for b in appts],
            'outstanding': [i for i in invs if i['status'] != 'paid'], 'unread_messages': unread_msgs,
            'unread_notifications': await db.notifications.count_documents({'user_id': user['_id'], 'read': False})}


@router.get('/notifications')
async def notifications(user=Depends(any_user)):
    items = await db.notifications.find({'user_id': user['_id']}).sort('created_at', -1).to_list(50)
    return {'items': [{k: n[k] for k in ('kind', 'title', 'text', 'link', 'read', 'created_at')} | {'id': n['_id']} for n in items],
            'unread': sum(1 for n in items if not n['read'])}


@router.post('/notifications/read')
async def notifications_read(user=Depends(any_user)):
    await db.notifications.update_many({'user_id': user['_id']}, {'$set': {'read': True}})
    return {'ok': True}


# ---------------- workflows & applications ----------------
@router.get('/workflows')
async def workflows(user=Depends(client_only)):
    lang = lang_of_user(user)
    docs = await db.content.find({'type': 'workflow', 'archived': {'$ne': True}}).sort('order', 1).to_list(100)
    return [v for v in (view(d, lang) for d in docs) if v and v.get('active') and v.get('profile_type') == user.get('profile_type')]


class AppIn(BaseModel):
    workflow_id: str
    destination_id: str
    package_id: Optional[str] = None


@router.post('/applications')
async def create_app(body: AppIn, user=Depends(client_only)):
    wf = await db.content.find_one({'_id': body.workflow_id, 'type': 'workflow'})
    wfv = {lg: view(wf, lg) for lg in LANGS} if wf else {}
    if not wf or not wfv['fr'] or not wfv['fr'].get('active') or wfv['fr'].get('profile_type') != user.get('profile_type'):
        err(422, 'validation', fields={'workflow_id': 'required'})
    dest = await db.content.find_one({'_id': body.destination_id, 'type': 'destination', 'archived': {'$ne': True}})
    if not dest or not view(dest, 'fr'):
        err(422, 'validation', fields={'destination_id': 'required'})
    pkg = await db.content.find_one({'_id': body.package_id, 'type': 'package'}) if body.package_id else None
    app = {'_id': new_id(), 'ref': None, 'user_id': user['_id'], 'workflow_id': wf['_id'], 'workflow': wfv,
           'destination_id': dest['_id'], 'destination_name': {lg: view(dest, lg)['name'] for lg in LANGS},
           'package_id': pkg and pkg['_id'], 'package_name': pkg and {lg: (view(pkg, lg) or {}).get('name') for lg in LANGS},
           'status': 'draft', 'stage_index': 0, 'fields': {}, 'consultant_id': None, 'created_at': now_iso()}
    await db.applications.insert_one(app)
    await event(app['_id'], 'created')
    return await detail(app, lang_of_user(user))


@router.get('/applications')
async def list_apps(user=Depends(client_only)):
    apps = await db.applications.find({'user_id': user['_id']}).sort('created_at', -1).to_list(100)
    return [await detail(a, lang_of_user(user)) for a in apps]


@router.get('/applications/{app_id}')
async def get_app(app_id: str, user=Depends(client_only)):
    return await detail(await load_app(app_id, user), lang_of_user(user))


class FieldsIn(BaseModel):
    fields: dict


@router.put('/applications/{app_id}')
async def save_app(app_id: str, body: FieldsIn, user=Depends(client_only)):
    app = await load_app(app_id, user)
    if app['status'] not in ('draft', 'reopened'):
        err(409, 'application_locked')
    keys = {f['key'] for f in wf_of(app, 'fr').get('form_fields', [])}
    await db.applications.update_one({'_id': app_id}, {'$set': {'fields': {k: str(v) for k, v in body.fields.items() if k in keys}}})
    return await detail(await load_app(app_id, user), lang_of_user(user))


async def next_consultant():
    cons = await db.users.find({'role': 'consultant', 'active': True}).sort('created_at', 1).to_list(100)
    if not cons:
        return None
    c = await db.counters.find_one_and_update({'_id': 'rr-consultant'}, {'$inc': {'seq': 1}}, upsert=True, return_document=True)
    return cons[(c['seq'] - 1) % len(cons)]['_id']


@router.post('/applications/{app_id}/submit')
async def submit_app(app_id: str, user=Depends(client_only)):
    app = await load_app(app_id, user)
    if app['status'] not in ('draft', 'reopened'):
        err(409, 'application_locked')
    lang = lang_of_user(user)
    d = await detail(app, lang)
    missing = [f['label'] for f in d['form_fields'] if f.get('required') and not (app.get('fields') or {}).get(f['key'], '').strip()]
    missing += [c['name'] for c in d['checklist'] if c.get('mandatory') and c['status'] in ('missing', 'rejected')]
    if missing:
        err(422, 'missing_items', items=missing)
    upd = {'status': 'submitted', 'submitted_at': now_iso()}
    if not app.get('ref'):
        upd['ref'] = await next_ref('A')
    if not app.get('consultant_id'):
        upd['consultant_id'] = await next_consultant()
    if app['stage_index'] == 0 and len(d['stages']) > 1:
        upd['stage_index'] = 1
    await db.applications.update_one({'_id': app_id}, {'$set': upd})
    await event(app_id, 'submitted', ref=upd.get('ref') or app['ref'])
    await notify(user['_id'], 'submitted', link=app_id, ref=upd.get('ref') or app['ref'])
    return await detail(await load_app(app_id, user), lang)


async def read_limited(file: UploadFile):
    ext = (file.filename or '').rsplit('.', 1)[-1].lower() if '.' in (file.filename or '') else ''
    if ext not in DOC_EXT:
        err(400, 'file_type_not_allowed')
    buf = bytearray()
    while chunk := await file.read(1024 * 1024):
        buf.extend(chunk)
        if len(buf) > DOC_MAX:
            err(413, 'file_too_large', max_mb=15)
    return ext, bytes(buf)


async def put_private(owner_id, ext, data):
    key = f'private/{owner_id}/{new_id()}.{ext}'
    try:
        await run_in_threadpool(storage.put, key, data, DOC_EXT[ext])
    except Exception:  # storage provider failure
        err(502, 'storage_error')
    return key


@router.post('/applications/{app_id}/documents/{item_key}')
async def upload_doc(app_id: str, item_key: str, file: UploadFile = File(...), user=Depends(client_only)):
    app = await load_app(app_id, user)
    item = next((x for x in wf_of(app, 'fr').get('documents', []) if x['key'] == item_key), None)
    if not item:
        err(404, 'not_found')
    last = await db.documents.find_one({'application_id': app_id, 'item_key': item_key}, sort=[('version', -1)])
    if last and last['status'] in ('uploaded', 'approved') and app['status'] == 'submitted' and last['status'] == 'approved':
        err(409, 'document_locked')
    ext, data = await read_limited(file)
    key = await put_private(user['_id'], ext, data)
    doc = {'_id': new_id(), 'application_id': app_id, 'user_id': user['_id'], 'item_key': item_key,
           'version': (last['version'] + 1) if last else 1, 'storage_key': key, 'original_name': file.filename,
           'mime': DOC_EXT[ext], 'size': len(data), 'status': 'uploaded', 'reason': None, 'created_at': now_iso()}
    await db.documents.insert_one(doc)
    await event(app_id, 'document_uploaded', doc=item['name'], version=doc['version'])
    return await detail(await load_app(app_id, user), lang_of_user(user))


async def send_file(key, mime, name):
    local = storage.local_file(key)
    data = local.read_bytes() if local else (await run_in_threadpool(storage.get, key))[0]
    return Response(content=data, media_type=mime, headers={'Content-Disposition': f'attachment; filename="{name}"',
                                                             'Cache-Control': 'private, no-store'})


@files.get('/documents/{doc_id}')
async def download_doc(doc_id: str, user=Depends(any_user)):
    doc = await db.documents.find_one({'_id': doc_id})
    if not doc:
        err(404, 'not_found')
    await load_app(doc['application_id'], user)
    return await send_file(doc['storage_key'], doc['mime'], doc['original_name'])


@files.get('/messages/{msg_id}')
async def download_attachment(msg_id: str, user=Depends(any_user)):
    m = await db.app_messages.find_one({'_id': msg_id})
    if not m or not m.get('attachment'):
        err(404, 'not_found')
    await load_app(m['application_id'], user)
    a = m['attachment']
    return await send_file(a['storage_key'], a['mime'], a['name'])


# ---------------- messages ----------------
async def thread(app_id, user):
    await db.app_messages.update_many({'application_id': app_id, 'sender_id': {'$ne': user['_id']}}, {'$set': {'read': True}})
    msgs = await db.app_messages.find({'application_id': app_id}).sort('created_at', 1).to_list(1000)
    return [{'id': m['_id'], 'body': m['body'], 'sender_name': m['sender_name'], 'sender_role': m['sender_role'], 'mine': m['sender_id'] == user['_id'],
             'attachment': m.get('attachment') and {'name': m['attachment']['name'], 'size': m['attachment']['size']}, 'created_at': m['created_at']} for m in msgs]


async def post_message(app, user, body, file):
    if not body.strip() and not file:
        err(422, 'validation', fields={'body': 'required'})
    att = None
    if file is not None and file.filename:
        ext, data = await read_limited(file)
        att = {'storage_key': await put_private(app['user_id'], ext, data), 'name': file.filename, 'mime': DOC_EXT[ext], 'size': len(data)}
    await db.app_messages.insert_one({'_id': new_id(), 'application_id': app['_id'], 'sender_id': user['_id'], 'sender_name': user['name'],
                                      'sender_role': user['role'], 'body': body.strip(), 'attachment': att, 'read': False, 'created_at': now_iso()})
    await event(app['_id'], 'message', sender=user['name'])
    if user['role'] != 'client':
        await notify(app['user_id'], 'message', link=app['_id'], ref=app.get('ref') or '')


@router.get('/applications/{app_id}/messages')
async def get_messages(app_id: str, user=Depends(client_only)):
    await load_app(app_id, user)
    return await thread(app_id, user)


@router.post('/applications/{app_id}/messages')
async def send_message(app_id: str, body: str = Form(''), file: Optional[UploadFile] = File(None), user=Depends(client_only)):
    app = await load_app(app_id, user)
    await post_message(app, user, body, file)
    return await thread(app_id, user)


# ---------------- appointments ----------------
class ApptIn(BaseModel):
    slot: str
    channel: str
    application_id: Optional[str] = None
    message: str = ''


@router.get('/appointments')
async def appointments(user=Depends(client_only)):
    items = await db.bookings.find({'user_id': user['_id']}).sort('slot', -1).to_list(100)
    return [{'id': b['_id'], 'ref': b['ref'], 'slot': b['slot'], 'channel': b['channel'], 'status': b['status'], 'application_id': b.get('application_id')} for b in items]


@router.post('/appointments')
async def book(body: ApptIn, user=Depends(client_only)):
    app = await load_app(body.application_id, user) if body.application_id else None
    dest = (app or {}).get('destination_name', {}).get('fr') or '-'
    res = await create_booking(BookingIn(slot=body.slot, name=user['name'], email=user['email'], phone=user.get('phone') or '+00000000',
                                         destination=dest, channel=body.channel, message=body.message, lang=lang_of_user(user)))
    await db.bookings.update_one({'ref': res['ref']}, {'$set': {'user_id': user['_id'], 'application_id': body.application_id}})
    await notify(user['_id'], 'appointment', when=datetime.fromisoformat(res['slot']).strftime('%d/%m/%Y %H:%M'))
    return res


@router.post('/appointments/{appt_id}/cancel')
async def cancel(appt_id: str, user=Depends(client_only)):
    b = await db.bookings.find_one({'_id': appt_id, 'user_id': user['_id'], 'status': 'confirmed'})
    if not b:
        err(404, 'not_found')
    if datetime.fromisoformat(b['slot']) - now() < timedelta(hours=24):
        err(409, 'cancel_too_late')
    await db.bookings.update_one({'_id': appt_id}, {'$set': {'status': 'cancelled', 'cancelled_at': now_iso()}})
    await notify(user['_id'], 'appointment_cancelled', when=datetime.fromisoformat(b['slot']).strftime('%d/%m/%Y %H:%M'))
    return {'ok': True}


# ---------------- quotes, invoices, PDFs ----------------
@router.get('/billing')
async def billing(user=Depends(client_only)):
    lang = lang_of_user(user)
    qs = await db.quotes.find({'user_id': user['_id']}).sort('created_at', -1).to_list(100)
    invs = await db.invoices.find({'user_id': user['_id']}).sort('created_at', -1).to_list(100)
    pay = (await settings_map(lang, False)).get('payment', {})
    return {'quotes': [quote_view(q, lang) for q in qs], 'invoices': [invoice_view(i) for i in invs], 'instructions': pay.get('instructions', '')}


def schedule_for(q, total):
    calc_inst = (q.get('calculation') or {}).get('installment') or {}
    amounts = calc_inst.get('amounts') if calc_inst.get('amounts') and sum(calc_inst['amounts']) == total else None
    n = len(amounts) if amounts else max(1, int(q.get('installments') or 1))
    if not amounts:
        amounts = [total // n] * n
        amounts[0] += total - sum(amounts)
    start = now().astimezone(TZ).date()
    return [{'n': i + 1, 'amount': a, 'due_date': (start + timedelta(days=30 * i)).isoformat()} for i, a in enumerate(amounts)]


@router.post('/quotes/{quote_id}/accept')
async def accept_quote(quote_id: str, user=Depends(client_only)):
    q = await db.quotes.find_one({'_id': quote_id, 'user_id': user['_id']})
    if not q:
        err(404, 'not_found')
    if quote_status(q) != 'sent' or not q.get('total'):
        err(409, 'quote_not_acceptable')
    inv = {'_id': new_id(), 'ref': await next_ref('F'), 'quote_id': q['_id'], 'quote_ref': q['ref'], 'user_id': user['_id'],
           'application_id': q.get('application_id'), 'total': int(q['total']), 'installments': schedule_for(q, int(q['total'])),
           'payments': [], 'lang': lang_of_user(user), 'created_at': now_iso()}
    await db.invoices.insert_one(inv)
    await db.quotes.update_one({'_id': quote_id}, {'$set': {'status': 'accepted', 'accepted_at': now_iso(), 'invoice_id': inv['_id']}})
    if inv['application_id']:
        await event(inv['application_id'], 'invoice', ref=inv['ref'])
    await notify(user['_id'], 'invoice', ref=inv['ref'])
    return invoice_view(inv)


STATUS_LABEL = {'fr': {'unpaid': 'Impayée', 'partial': 'Partiellement payée', 'paid': 'Payée', 'sent': 'Envoyé', 'accepted': 'Accepté',
                       'requested': 'Demandé', 'expired': 'Expiré'},
                'en': {'unpaid': 'Unpaid', 'partial': 'Partially paid', 'paid': 'Paid', 'sent': 'Sent', 'accepted': 'Accepted',
                       'requested': 'Requested', 'expired': 'Expired'}}


async def pdf_footer(lang):
    s = await settings_map(lang, False)
    return {**(s.get('footer') or {}), **{k: (s.get('contact') or {}).get(k) for k in ('phone', 'whatsapp', 'email')}}


def pdf_response(data, name):
    return Response(content=data, media_type='application/pdf', headers={'Content-Disposition': f'inline; filename="{name}.pdf"'})


async def quote_pdf(q, user, lang):
    qv = quote_view(q, lang)
    calc = q.get('calculation') or {}
    lines = []
    if calc.get('base') is not None and not calc.get('on_quote'):
        lines.append((f"{q.get('destination_name') or ''} — {(calc.get('package') or {}).get('name') or ''}", calc['base'] + ((calc.get('package') or {}).get('extra') or 0)))
        lines += [(o['name'], o['price']) for o in calc.get('options', [])]
        lines += [(p['name'], -p['amount']) for p in calc.get('promotions', [])]
    else:
        lines.append((qv['description'] or q.get('destination_name') or '-', qv['total'] or 0))
    doc = {'ref': q['ref'], 'date': q['created_at'][:10], 'client': user['name'], 'total': qv['total'] or 0, 'valid_until': q.get('valid_until')}
    sched = schedule_for(q, int(qv['total'] or 0)) if qv['total'] else []
    return build_pdf('quote', lang, doc, lines, sched, await pdf_footer(lang), STATUS_LABEL[lang].get(qv['status'], ''))


async def invoice_pdf(inv, user, lang):
    v = invoice_view(inv)
    doc = {'ref': inv['ref'], 'date': inv['created_at'][:10], 'client': user['name'], 'total': inv['total']}
    label = f"{'Devis' if lang == 'fr' else 'Quote'} {inv.get('quote_ref') or ''}"
    return build_pdf('invoice', lang, doc, [(label, inv['total'])], v['installments'], await pdf_footer(lang),
                     STATUS_LABEL[lang][v['status']], v['payments'])


@files.get('/quotes/{quote_id}.pdf')
async def quote_pdf_route(quote_id: str, lang: str = '', user=Depends(any_user)):
    q = await db.quotes.find_one({'_id': quote_id})
    if not q or (user['role'] == 'client' and q.get('user_id') != user['_id']) or user['role'] == 'editor':
        err(404, 'not_found')
    owner = await db.users.find_one({'_id': q.get('user_id')}) or {'name': q.get('name'), 'lang': q.get('lang')}
    lg = lang if lang in LANGS else lang_of_user(owner)
    return pdf_response(await quote_pdf(q, owner, lg), q['ref'])


@files.get('/invoices/{inv_id}.pdf')
async def invoice_pdf_route(inv_id: str, lang: str = '', user=Depends(any_user)):
    inv = await db.invoices.find_one({'_id': inv_id})
    if not inv or (user['role'] == 'client' and inv['user_id'] != user['_id']) or user['role'] == 'editor':
        err(404, 'not_found')
    owner = await db.users.find_one({'_id': inv['user_id']})
    lg = lang if lang in LANGS else lang_of_user(owner)
    return pdf_response(await invoice_pdf(inv, owner, lg), inv['ref'])


# ---------------- staff (minimal, REQ-103) ----------------
@staff.get('/applications')
async def staff_apps(user=Depends(staff_only)):
    q = {} if user['role'] == 'admin' else {'consultant_id': user['_id']}
    apps = await db.applications.find(q).sort('created_at', -1).to_list(500)
    users = {u['_id']: u for u in await db.users.find({'_id': {'$in': list({a['user_id'] for a in apps} | {a.get('consultant_id') for a in apps})}}).to_list(1000)}
    lang = lang_of_user(user)
    return [{'id': a['_id'], 'ref': a.get('ref'), 'status': a['status'], 'stage': (wf_of(a, lang).get('stages') or [{}])[a['stage_index']].get('name'),
             'client': users.get(a['user_id'], {}).get('name'), 'consultant': users.get(a.get('consultant_id'), {}).get('name'),
             'destination': a['destination_name'].get(lang), 'created_at': a['created_at'],
             'unread': await db.app_messages.count_documents({'application_id': a['_id'], 'sender_role': 'client', 'read': False})} for a in apps]


@staff.get('/applications/{app_id}')
async def staff_app(app_id: str, user=Depends(staff_only)):
    app = await load_app(app_id, user)
    d = await detail(app, lang_of_user(user), staff_view=True)
    d['messages'] = await thread(app_id, user)
    d['quotes'] = [quote_view(q, lang_of_user(user)) for q in await db.quotes.find({'user_id': app['user_id']}).sort('created_at', -1).to_list(100)]
    d['invoices'] = [invoice_view(i) for i in await db.invoices.find({'user_id': app['user_id']}).sort('created_at', -1).to_list(100)]
    return d


class StageIn(BaseModel):
    stage_index: int


@staff.post('/applications/{app_id}/stage')
async def set_stage(app_id: str, body: StageIn, user=Depends(staff_only)):
    app = await load_app(app_id, user)
    stages = wf_of(app, 'fr').get('stages', [])
    if not 0 <= body.stage_index < len(stages):
        err(422, 'validation')
    upd = {'stage_index': body.stage_index}
    if body.stage_index == len(stages) - 1:
        upd['status'] = 'completed'
    elif app['status'] == 'completed':
        upd['status'] = 'submitted'
    await db.applications.update_one({'_id': app_id}, {'$set': upd})
    owner = await db.users.find_one({'_id': app['user_id']})
    name = wf_of(app, lang_of_user(owner)).get('stages')[body.stage_index]['name']
    await event(app_id, 'stage', stage={lg: wf_of(app, lg)['stages'][body.stage_index]['name'] for lg in LANGS}, by=user['name'])
    await notify(app['user_id'], 'stage', link=app_id, ref=app.get('ref') or '', stage=name)
    return {'ok': True}


@staff.post('/applications/{app_id}/reopen')
async def reopen(app_id: str, user=Depends(staff_only)):
    app = await load_app(app_id, user)
    await db.applications.update_one({'_id': app_id}, {'$set': {'status': 'reopened'}})
    await event(app_id, 'reopened', by=user['name'])
    await notify(app['user_id'], 'reopened', link=app_id, ref=app.get('ref') or '')
    return {'ok': True}


class ReviewIn(BaseModel):
    status: str
    reason: str = ''


@staff.post('/documents/{doc_id}/review')
async def review(doc_id: str, body: ReviewIn, user=Depends(staff_only)):
    doc = await db.documents.find_one({'_id': doc_id})
    if not doc:
        err(404, 'not_found')
    app = await load_app(doc['application_id'], user)
    if body.status not in ('approved', 'rejected') or (body.status == 'rejected' and not body.reason.strip()):
        err(422, 'validation', fields={'reason': 'required'})
    await db.documents.update_one({'_id': doc_id}, {'$set': {'status': body.status, 'reason': body.reason.strip() or None,
                                                             'reviewed_by': user['_id'], 'reviewed_at': now_iso()}})
    owner = await db.users.find_one({'_id': app['user_id']})
    item = {lg: next((x['name'] for x in wf_of(app, lg).get('documents', []) if x['key'] == doc['item_key']), doc['item_key']) for lg in LANGS}
    await event(app['_id'], f'document_{body.status}', doc=item, version=doc['version'], reason=body.reason.strip())
    await notify(app['user_id'], f'doc_{body.status}', link=app['_id'], doc=item[lang_of_user(owner)], reason=body.reason.strip())
    return {'ok': True}


@staff.post('/applications/{app_id}/messages')
async def staff_message(app_id: str, body: str = Form(''), file: Optional[UploadFile] = File(None), user=Depends(staff_only)):
    app = await load_app(app_id, user)
    await post_message(app, user, body, file)
    return await thread(app_id, user)


class SendQuoteIn(BaseModel):
    application_id: str
    total: int
    description_fr: str = ''
    description_en: str = ''
    installments: int = 1
    valid_until: str = ''


@staff.post('/quotes')
async def send_quote(body: SendQuoteIn, user=Depends(staff_only)):
    app = await load_app(body.application_id, user)
    owner = await db.users.find_one({'_id': app['user_id']})
    if body.total <= 0 or not 1 <= body.installments <= 12:
        err(422, 'validation')
    lang = lang_of_user(owner)
    q = {'_id': new_id(), 'ref': await next_ref('Q'), 'status': 'sent', 'lang': lang, 'name': owner['name'], 'email': owner['email'],
         'phone': owner.get('phone', ''), 'user_id': owner['_id'], 'application_id': app['_id'],
         'destination_name': app['destination_name'].get(lang), 'description': {'fr': body.description_fr, 'en': body.description_en or body.description_fr},
         'total': body.total, 'installments': body.installments, 'calculation': None,
         'valid_until': body.valid_until or (now().astimezone(TZ).date() + timedelta(days=30)).isoformat(), 'created_at': now_iso(), 'sent_by': user['_id']}
    await db.quotes.insert_one(q)
    await event(app['_id'], 'quote', ref=q['ref'])
    await notify(owner['_id'], 'quote', link=app['_id'], ref=q['ref'])
    return quote_view(q, lang)


class PaymentIn(BaseModel):
    amount: int
    method: str
    date: str = ''
    note: str = ''


@staff.post('/invoices/{inv_id}/payments')
async def record_payment(inv_id: str, body: PaymentIn, user=Depends(staff_only)):
    inv = await db.invoices.find_one({'_id': inv_id})
    if not inv:
        err(404, 'not_found')
    if inv.get('application_id'):
        await load_app(inv['application_id'], user)
    elif user['role'] != 'admin':
        err(403, 'forbidden')
    v = invoice_view(inv)
    if body.amount <= 0 or body.amount > v['remaining'] or body.method not in ('cash', 'transfer', 'mobile_money'):
        err(422, 'validation', fields={'amount': 'invalid_amount'})
    p = {'id': new_id(), 'amount': body.amount, 'method': body.method, 'date': body.date or now().astimezone(TZ).date().isoformat(),
         'note': body.note, 'recorded_by': user['name'], 'created_at': now_iso()}
    await db.invoices.update_one({'_id': inv_id}, {'$push': {'payments': p}})
    if inv.get('application_id'):
        await event(inv['application_id'], 'payment', ref=inv['ref'], amount=body.amount)
    await notify(inv['user_id'], 'payment', ref=inv['ref'], amount=fmt_xof(body.amount))
    return invoice_view(await db.invoices.find_one({'_id': inv_id}))
