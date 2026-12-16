import time
from collections import defaultdict, deque
from datetime import date, datetime, timedelta
from typing import List, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response
from pydantic import BaseModel
from pymongo.errors import DuplicateKeyError

from core import (EMAIL_RE, LANGS, PHONE_RE, client_ip, db, err, new_id, next_ref, now, now_iso,
                  preview_mode, public_items, view)
from emails import queue_email

router = APIRouter(prefix='/api/public', tags=['public'])
PUBLIC_TYPES = {'page', 'destination', 'service', 'package', 'option', 'currency', 'installment', 'scholarship',
                'university', 'testimonial', 'blog_category', 'faq'}
CHANNELS = ('in_person', 'phone', 'whatsapp', 'video')
TZ = ZoneInfo('Africa/Abidjan')
DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']


def lang_of(lang: str) -> str:
    return lang if lang in LANGS else 'fr'


async def settings_map(lang, preview):
    items = await public_items('settings', lang, preview)
    return {i['key']: i for i in items}


@router.get('/bootstrap')
async def bootstrap(lang: str = 'fr', preview: bool = Depends(preview_mode)):
    lang = lang_of(lang)
    pages = await public_items('page', lang, preview)
    menus = await public_items('menu', lang, preview)
    dests = await public_items('destination', lang, preview)
    all_pages = await db.content.find({'type': 'page', 'archived': {'$ne': True}}).to_list(500)
    alt = {}
    for d in all_pages:
        alt[d['_id']] = {lg: (view(d, lg, preview) or {}).get('slug') for lg in LANGS}
    return {
        'settings': await settings_map(lang, preview),
        'menus': {m['key']: m.get('items', []) for m in menus},
        'pages': [{'id': p['id'], 'key': p.get('system_key'), 'slug': p.get('slug'), 'title': p.get('title'),
                   'slugs': alt.get(p['id'])} for p in pages],
        'destinations': [{'id': d['id'], 'slug': d.get('slug'), 'name': d.get('name')} for d in dests],
        'preview': preview,
    }


def _alt_slugs(doc, preview):
    return {lg: (view(doc, lg, preview) or {}).get('slug') for lg in LANGS}


async def find_by_slug(type_, slug, lang, preview):
    docs = await db.content.find({'type': type_, 'archived': {'$ne': True}}).to_list(2000)
    for d in docs:
        v = view(d, lang, preview)
        if v is not None and (v.get('slug') or '') == slug:
            v['alternates'] = _alt_slugs(d, preview)
            return v
    err(404, 'not_found')


@router.get('/page')
async def page_by_slug(slug: str = '', lang: str = 'fr', preview: bool = Depends(preview_mode)):
    return await find_by_slug('page', slug.strip('/'), lang_of(lang), preview)


@router.get('/destination/{slug}')
async def destination_by_slug(slug: str, lang: str = 'fr', preview: bool = Depends(preview_mode)):
    return await find_by_slug('destination', slug, lang_of(lang), preview)


@router.get('/blog')
async def blog_list(lang: str = 'fr', category: str = '', page: int = 1, per_page: int = 6,
                    preview: bool = Depends(preview_mode)):
    posts = await public_items('blog_post', lang_of(lang), preview)
    posts.sort(key=lambda p: p.get('date') or '', reverse=True)
    if category:
        posts = [p for p in posts if p.get('category') == category]
    per_page = max(1, min(per_page, 24))
    total = len(posts)
    start = (max(page, 1) - 1) * per_page
    return {'items': posts[start:start + per_page], 'total': total, 'page': page,
            'pages': max(1, -(-total // per_page))}


@router.get('/blog/{slug}')
async def blog_post(slug: str, lang: str = 'fr', preview: bool = Depends(preview_mode)):
    return await find_by_slug('blog_post', slug, lang_of(lang), preview)


@router.get('/items/{type_}')
async def items(type_: str, lang: str = 'fr', preview: bool = Depends(preview_mode)):
    if type_ not in PUBLIC_TYPES:
        err(404, 'unknown_type')
    return await public_items(type_, lang_of(lang), preview)


# ---------- pricing & calculator ----------
def applies(ids, target):
    return not ids or target in ids


def promo_active(p, today):
    if not p.get('active', True):
        return False
    if p.get('valid_from') and p['valid_from'] > today:
        return False
    if p.get('valid_to') and p['valid_to'] < today:
        return False
    return True


class CalcIn(BaseModel):
    destination_id: str
    package_id: Optional[str] = None
    option_ids: List[str] = []
    installment_id: Optional[str] = None
    promo_code: str = ''
    lang: str = 'fr'


async def calculate(body: CalcIn, preview: bool):
    lang = lang_of(body.lang)
    dests = {d['id']: d for d in await public_items('destination', lang, preview)}
    dest = dests.get(body.destination_id)
    if not dest:
        err(404, 'destination_not_found')
    res = {'destination': {'id': dest['id'], 'name': dest.get('name')}, 'on_quote': dest.get('pricing_mode') == 'quote'}
    if res['on_quote']:
        return res
    packages = [p for p in await public_items('package', lang, preview) if applies(p.get('destinations'), dest['id'])]
    pkg = next((p for p in packages if p['id'] == body.package_id), packages[0] if packages else None)
    options = [o for o in await public_items('option', lang, preview)
               if o['id'] in body.option_ids and applies(o.get('destinations'), dest['id'])]
    base = int(dest.get('price') or 0)
    extra = int((pkg or {}).get('extra') or 0)
    opt_total = sum(int(o.get('price') or 0) for o in options)
    subtotal = base + extra + opt_total
    today = now().astimezone(TZ).date().isoformat()
    promos_all = await public_items('promotion', lang, preview)
    code = body.promo_code.strip().upper()
    promos, discount, code_valid = [], 0, None
    for p in promos_all:
        if not promo_active(p, today) or not applies(p.get('destinations'), dest['id']):
            continue
        pcode = (p.get('code') or '').strip().upper()
        if pcode and pcode != code:
            continue
        if pcode:
            code_valid = True
        amount = round(subtotal * float(p.get('value') or 0) / 100) if p.get('kind') == 'percent' else int(p.get('value') or 0)
        promos.append({'id': p['id'], 'name': p.get('name'), 'code': pcode or None, 'amount': amount,
                       'kind': p.get('kind'), 'value': p.get('value')})
        discount += amount
    if code and not code_valid:
        code_valid = False
    discount = min(discount, subtotal)
    total = subtotal - discount
    plans = [i for i in await public_items('installment', lang, preview)
             if applies(i.get('packages'), (pkg or {}).get('id'))]
    plans.sort(key=lambda i: int(i.get('count') or 1))
    plan = next((i for i in plans if i['id'] == body.installment_id), plans[0] if plans else None)
    n = max(1, int((plan or {}).get('count') or 1))
    amounts = [total // n] * n
    amounts[0] += total - sum(amounts)
    currencies = await public_items('currency', lang, preview)
    res.update({
        'base': base, 'package': pkg and {'id': pkg['id'], 'name': pkg.get('name'), 'extra': extra},
        'options': [{'id': o['id'], 'name': o.get('name'), 'price': int(o.get('price') or 0)} for o in options],
        'subtotal': subtotal, 'promotions': promos, 'discount': discount, 'total': total,
        'promo_code_valid': code_valid,
        'installment': plan and {'id': plan['id'], 'name': plan.get('name'), 'count': n, 'amounts': amounts},
        'conversions': [{'code': c.get('code'), 'symbol': c.get('symbol'),
                         'amount': round(total * float(c.get('rate') or 0), int(c.get('decimals') or 0))}
                        for c in currencies if c.get('code') != 'XOF' and c.get('rate')],
    })
    return res


@router.post('/quote/calculate')
async def quote_calculate(body: CalcIn, preview: bool = Depends(preview_mode)):
    return await calculate(body, preview)


@router.get('/pricing')
async def pricing(lang: str = 'fr', preview: bool = Depends(preview_mode)):
    lang = lang_of(lang)
    out_dests = []
    for d in await public_items('destination', lang, preview):
        entry = {'id': d['id'], 'slug': d.get('slug'), 'name': d.get('name'), 'tagline': d.get('tagline'),
                 'image': d.get('image'), 'pricing_mode': d.get('pricing_mode'), 'price': d.get('price'),
                 'services': [s.get('title') for s in d.get('services', [])][:5]}
        if d.get('pricing_mode') != 'quote':
            calc = await calculate(CalcIn(destination_id=d['id'], lang=lang), preview)
            entry.update({'from_price': calc['subtotal'], 'promo_price': calc['total'] if calc['discount'] else None,
                          'promotions': calc['promotions']})
        out_dests.append(entry)
    return {'destinations': out_dests,
            'packages': await public_items('package', lang, preview),
            'installments': sorted(await public_items('installment', lang, preview), key=lambda i: int(i.get('count') or 1))}


def validate_contact(name, email, phone, phone_required=True):
    errors = {}
    if not (name or '').strip():
        errors['name'] = 'required'
    if not (email or '').strip():
        errors['email'] = 'required'
    elif not EMAIL_RE.match(email.strip()):
        errors['email'] = 'invalid_email'
    if not (phone or '').strip():
        if phone_required:
            errors['phone'] = 'required'
    elif not PHONE_RE.match(phone.strip()):
        errors['phone'] = 'invalid_phone'
    return errors


async def add_lead(source, ref, name, email, phone, lang, destination=None, message=None):
    await db.leads.insert_one({'_id': new_id(), 'source': source, 'ref': ref, 'name': name, 'email': email,
                               'phone': phone, 'lang': lang, 'destination': destination, 'message': message,
                               'status': 'new', 'created_at': now_iso()})


class QuoteIn(CalcIn):
    name: str = ''
    email: str = ''
    phone: str = ''
    message: str = ''


def fmt_xof(n):
    return f'{n:,}'.replace(',', ' ') + ' FCFA'


@router.post('/quotes')
async def submit_quote(body: QuoteIn, preview: bool = Depends(preview_mode)):
    errors = validate_contact(body.name, body.email, body.phone)
    if errors:
        err(422, 'validation', fields=errors)
    lang = lang_of(body.lang)
    calc = await calculate(body, preview)
    ref = await next_ref('Q')
    status = 'quote_requested' if calc['on_quote'] else 'quoted'
    dest_name = calc['destination']['name']
    doc = {'_id': new_id(), 'ref': ref, 'status': status, 'lang': lang, 'name': body.name.strip(),
           'email': body.email.strip().lower(), 'phone': body.phone.strip(), 'message': body.message.strip(),
           'destination_id': body.destination_id, 'destination_name': dest_name, 'calculation': calc,
           'total': calc.get('total'), 'created_at': now_iso()}
    await db.quotes.insert_one(doc)
    await add_lead('quote', ref, doc['name'], doc['email'], doc['phone'], lang, dest_name, doc['message'])
    if calc['on_quote']:
        await queue_email(doc['email'], lang, 'quote_requested', {'name': doc['name'], 'ref': ref, 'destination': dest_name})
    else:
        inst = calc.get('installment') or {}
        lines = ' / '.join(fmt_xof(a) for a in inst.get('amounts', []))
        label = ('Échéancier : ' if lang == 'fr' else 'Installments: ') + lines if inst.get('count', 1) > 1 else ''
        await queue_email(doc['email'], lang, 'quote', {'name': doc['name'], 'ref': ref, 'destination': dest_name,
                                                         'total': fmt_xof(calc['total']), 'installments': label})
    return {'ref': ref, 'status': status, 'calculation': calc}


# ---------- booking ----------
async def booking_config():
    doc = await db.content.find_one({'type': 'settings', 'key': 'booking'})
    return view(doc, 'fr') if doc else {}


def generate_slots(cfg, start: date, days: int):
    minutes = int(cfg.get('slot_minutes') or 30)
    notice = int(cfg.get('min_notice_hours') or 0)
    blocked = {b.get('date') for b in cfg.get('blocked_dates') or []}
    earliest = now() + timedelta(hours=notice)
    result = {}
    for i in range(days):
        day = start + timedelta(days=i)
        if day.isoformat() in blocked:
            continue
        dname = DAYS[day.weekday()]
        slots = []
        for w in cfg.get('weekly_hours') or []:
            if w.get('day') != dname:
                continue
            h1, m1 = map(int, w['start'].split(':'))
            h2, m2 = map(int, w['end'].split(':'))
            t = datetime(day.year, day.month, day.day, h1, m1, tzinfo=TZ)
            end = datetime(day.year, day.month, day.day, h2, m2, tzinfo=TZ)
            while t + timedelta(minutes=minutes) <= end:
                if t >= earliest:
                    slots.append(t.isoformat())
                t += timedelta(minutes=minutes)
        if slots:
            result[day.isoformat()] = sorted(set(slots))
    return result


@router.get('/booking/slots')
async def booking_slots(days: Optional[int] = None):
    cfg = await booking_config()
    horizon = min(int(days or cfg.get('days_ahead') or 30), 90)
    today = now().astimezone(TZ).date()
    slots = generate_slots(cfg, today, horizon)
    taken = {b['slot'] async for b in db.bookings.find({'status': 'confirmed'}, {'slot': 1})}
    return {'timezone': 'Africa/Abidjan', 'slot_minutes': int(cfg.get('slot_minutes') or 30),
            'days': [{'date': d, 'slots': [s for s in v if s not in taken]} for d, v in slots.items()],
            'channels': list(CHANNELS)}


class BookingIn(BaseModel):
    slot: str
    name: str = ''
    email: str = ''
    phone: str = ''
    destination: str = ''
    channel: str = ''
    message: str = ''
    lang: str = 'fr'


@router.post('/bookings')
async def create_booking(body: BookingIn):
    errors = validate_contact(body.name, body.email, body.phone)
    if body.channel not in CHANNELS:
        errors['channel'] = 'required'
    if not body.destination.strip():
        errors['destination'] = 'required'
    if errors:
        err(422, 'validation', fields=errors)
    cfg = await booking_config()
    try:
        slot_dt = datetime.fromisoformat(body.slot).astimezone(TZ)
    except ValueError:
        err(422, 'validation', fields={'slot': 'required'})
    valid = generate_slots(cfg, slot_dt.date(), 1).get(slot_dt.date().isoformat(), [])
    if slot_dt.isoformat() not in valid:
        err(409, 'slot_unavailable')
    if await db.bookings.find_one({'slot': slot_dt.isoformat(), 'status': 'confirmed'}):
        err(409, 'slot_unavailable')
    lang = lang_of(body.lang)
    ref = await next_ref('B')
    doc = {'_id': new_id(), 'ref': ref, 'slot': slot_dt.isoformat(), 'status': 'confirmed', 'lang': lang,
           'name': body.name.strip(), 'email': body.email.strip().lower(), 'phone': body.phone.strip(),
           'destination': body.destination.strip(), 'channel': body.channel, 'message': body.message.strip(),
           'created_at': now_iso()}
    try:
        await db.bookings.insert_one(doc)
    except DuplicateKeyError:
        err(409, 'slot_unavailable')
    await add_lead('booking', ref, doc['name'], doc['email'], doc['phone'], lang, doc['destination'], doc['message'])
    channel_labels = {'fr': {'in_person': 'En agence', 'phone': 'Téléphone', 'whatsapp': 'WhatsApp', 'video': 'Visioconférence'},
                      'en': {'in_person': 'In person', 'phone': 'Phone', 'whatsapp': 'WhatsApp', 'video': 'Video call'}}
    when = slot_dt.strftime('%d/%m/%Y %H:%M')
    await queue_email(doc['email'], lang, 'booking', {'name': doc['name'], 'ref': ref, 'when': when,
                                                       'channel': channel_labels[lang][body.channel]})
    return {'ref': ref, 'slot': doc['slot'], 'channel': body.channel}


# ---------- contact ----------
_hits: dict[str, deque] = defaultdict(deque)
RATE_LIMIT = 5


class ContactIn(BaseModel):
    name: str = ''
    email: str = ''
    phone: str = ''
    subject: str = ''
    message: str = ''
    lang: str = 'fr'


@router.post('/contact')
async def contact(body: ContactIn, request: Request):
    ip = client_ip(request)
    q, t = _hits[ip], time.time()
    while q and q[0] < t - 60:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        err(429, 'rate_limited')
    q.append(t)
    errors = validate_contact(body.name, body.email, body.phone, phone_required=False)
    if not body.message.strip():
        errors['message'] = 'required'
    if errors:
        err(422, 'validation', fields=errors)
    lang = lang_of(body.lang)
    doc = {'_id': new_id(), 'name': body.name.strip(), 'email': body.email.strip().lower(), 'phone': body.phone.strip(),
           'subject': body.subject.strip(), 'message': body.message.strip(), 'lang': lang, 'ip': ip, 'created_at': now_iso()}
    await db.messages.insert_one(doc)
    await add_lead('contact', None, doc['name'], doc['email'], doc['phone'], lang, None, doc['message'])
    await queue_email(doc['email'], lang, 'contact', {'name': doc['name'], 'message': doc['message']})
    return {'ok': True}


# ---------- sitemap ----------
seo_router = APIRouter(tags=['seo'])


@seo_router.get('/api/sitemap.xml')
async def sitemap(request: Request):
    base = (request.headers.get('x-forwarded-proto', request.url.scheme) + '://' +
            request.headers.get('x-forwarded-host', request.headers.get('host', ''))).rstrip('/')
    urls = []

    def add(paths):
        if not paths.get('fr') and not paths.get('en'):
            return
        links = ''.join(f'<xhtml:link rel="alternate" hreflang="{lg}" href="{base}{p}"/>' for lg, p in paths.items() if p)
        links += f'<xhtml:link rel="alternate" hreflang="x-default" href="{base}{paths.get("fr") or paths.get("en")}"/>'
        for p in paths.values():
            if p:
                urls.append(f'<url><loc>{base}{p}</loc>{links}</url>')

    for type_, prefix in (('page', ''), ('destination', 'destinations/'), ('blog_post', 'blog/')):
        docs = await db.content.find({'type': type_, 'archived': {'$ne': True}}).to_list(2000)
        for d in docs:
            pub = d.get('published') or {}
            paths = {}
            for lg in LANGS:
                v = pub.get(lg)
                if v is not None:
                    slug = v.get('slug') or ''
                    paths[lg] = f'/{lg}/' + (prefix + slug if slug else prefix.rstrip('/'))
            add(paths)
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
           'xmlns:xhtml="http://www.w3.org/1999/xhtml">' + ''.join(urls) + '</urlset>')
    return Response(content=xml, media_type='application/xml')
