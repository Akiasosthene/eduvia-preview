# Eduvia Phase 1 API regression suite (public site, calculator, quotes, bookings, contact, auth, RBAC, CMS, media, records)
import os
import re
import uuid

import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f'{BASE_URL}/api'
ADMIN = ('admin@eduvia.demo', 'Admin#2026')
CLIENT = ('student@eduvia.demo', 'Client#2026')
EDITOR = ('editor@eduvia.demo', 'Editor#2026')
YEAR_RE = r'^EDV-Q-\d{4}-\d{4}$'


def login(email, pw):
    r = requests.post(f'{API}/auth/login', json={'email': email, 'password': pw})
    if r.status_code != 200:
        pytest.skip(f'login failed for {email}: {r.status_code}')
    return r.json()['token']


def H(tok):
    return {'Authorization': f'Bearer {tok}'}


@pytest.fixture(scope='module')
def admin_tok():
    return login(*ADMIN)


@pytest.fixture(scope='module')
def dests():
    d = requests.get(f'{API}/public/pricing?lang=fr').json()
    return {x['slug']: x for x in d['destinations']}, d['packages'], d['installments']


@pytest.fixture(scope='module')
def options():
    return {o['name']: o for o in requests.get(f'{API}/public/items/option?lang=fr').json()}


# ---------- health / seo ----------
class TestHealthSeo:
    def test_health(self):
        assert requests.get(f'{API}/health').json() == {'ok': True}

    def test_openapi(self):
        r = requests.get(f'{API}/openapi.json')
        assert r.status_code == 200 and 'paths' in r.json()

    def test_sitemap_frontend_origin(self):
        r = requests.get(f'{BASE_URL}/sitemap.xml')
        assert r.status_code == 200
        assert '<urlset' in r.text and '/fr/' in r.text and '/en/' in r.text
        assert 'hreflang="x-default"' in r.text


# ---------- pricing & calculator ----------
class TestPricingCalculator:
    def test_pricing_values(self, dests):
        d, pkgs, inst = dests
        assert d['france']['price'] == 350000 and d['irlande']['price'] == 400000
        assert d['canada']['pricing_mode'] == 'quote' and d['chine']['pricing_mode'] == 'quote'
        assert {p['name'] for p in pkgs} >= {'Essentiel', 'Premium'}
        assert sorted(int(i['count']) for i in inst) == [1, 2, 3]

    def test_calc_premium_options_promo_installments(self, dests, options):
        d, pkgs, inst = dests
        prem = next(p for p in pkgs if p['name'] == 'Premium')
        plan2 = next(i for i in inst if int(i['count']) == 2)
        body = {'destination_id': d['france']['id'], 'package_id': prem['id'],
                'option_ids': [o['id'] for o in options.values()], 'installment_id': plan2['id'],
                'promo_code': 'bienvenue10', 'lang': 'fr'}
        r = requests.post(f'{API}/public/quote/calculate', json=body).json()
        assert r['subtotal'] == 350000 + 150000 + 50000 + 25000
        assert r['promo_code_valid'] is True
        assert r['discount'] == 57500 and r['total'] == 517500
        assert len(r['installment']['amounts']) == 2 and sum(r['installment']['amounts']) == r['total']

    def test_calc_invalid_promo(self, dests):
        d, _, _ = dests
        r = requests.post(f'{API}/public/quote/calculate', json={'destination_id': d['france']['id'], 'promo_code': 'NOPE'}).json()
        assert r['promo_code_valid'] is False and r['discount'] == 0 and r['total'] == 350000

    def test_calc_canada_on_quote(self, dests):
        d, _, _ = dests
        r = requests.post(f'{API}/public/quote/calculate', json={'destination_id': d['canada']['id']}).json()
        assert r['on_quote'] is True and 'total' not in r


# ---------- quotes ----------
class TestQuotes:
    def test_quote_france(self, dests, admin_tok):
        d, _, _ = dests
        r = requests.post(f'{API}/public/quotes', json={'destination_id': d['france']['id'], 'name': 'TEST_Quote',
                                                        'email': 'test_quote@example.com', 'phone': '+225 07 00 00 00 01'})
        assert r.status_code == 200, r.text
        j = r.json()
        assert re.match(YEAR_RE, j['ref']) and j['status'] == 'quoted'
        emails = requests.get(f'{API}/admin/records/emails', headers=H(admin_tok)).json()['items']
        mine = [e for e in emails if e.get('to') == 'test_quote@example.com' or e.get('email') == 'test_quote@example.com']
        assert mine and mine[0]['status'] == 'queued'

    def test_quote_canada_requested(self, dests):
        d, _, _ = dests
        r = requests.post(f'{API}/public/quotes', json={'destination_id': d['canada']['id'], 'name': 'TEST_Quote2',
                                                        'email': 'test_quote@example.com', 'phone': '+225 07 00 00 00 01'})
        assert r.status_code == 200 and r.json()['status'] == 'quote_requested'

    def test_quote_validation(self, dests, admin_tok):
        d, _, _ = dests
        before = requests.get(f'{API}/admin/records/quotes', headers=H(admin_tok)).json()['total']
        r = requests.post(f'{API}/public/quotes', json={'destination_id': d['france']['id'], 'name': 'TEST_x',
                                                        'email': 'bad', 'phone': ''})
        assert r.status_code == 422
        f = r.json()['detail']['fields']
        assert f['email'] == 'invalid_email' and f['phone'] == 'required'
        after = requests.get(f'{API}/admin/records/quotes', headers=H(admin_tok)).json()['total']
        assert before == after


# ---------- bookings ----------
class TestBookings:
    def test_book_and_double_book(self):
        s = requests.get(f'{API}/public/booking/slots').json()
        days = [x for x in s['days'] if x['slots']]
        slot = days[-1]['slots'][-1]
        body = {'slot': slot, 'name': 'TEST_Booker', 'email': 'test_booking@example.com', 'phone': '+225 07 00 00 00 02',
                'destination': 'France', 'channel': 'whatsapp', 'lang': 'fr'}
        r1 = requests.post(f'{API}/public/bookings', json=body)
        assert r1.status_code == 200, r1.text
        assert r1.json()['ref'].startswith('EDV-B-')
        r2 = requests.post(f'{API}/public/bookings', json=body)
        assert r2.status_code == 409 and r2.json()['detail']['code'] == 'slot_unavailable'
        s2 = requests.get(f'{API}/public/booking/slots').json()
        all_slots = [x for d in s2['days'] for x in d['slots']]
        assert slot not in all_slots

    def test_booking_invalid_slot(self):
        r = requests.post(f'{API}/public/bookings', json={'slot': '2020-01-01T03:00:00+00:00', 'name': 'TEST_b',
                                                          'email': 'test_booking@example.com', 'phone': '+225 0700000003',
                                                          'destination': 'France', 'channel': 'phone'})
        assert r.status_code == 409


# ---------- contact ----------
class TestContact:
    def test_contact_rate_limit(self):
        ip = f'10.{uuid.uuid4().int % 250}.{uuid.uuid4().int % 250}.77'
        hdr = {'X-Forwarded-For': ip}
        body = {'name': 'TEST_Contact', 'email': 'test_contact@example.com', 'message': 'hello test', 'lang': 'fr'}
        codes = [requests.post(f'{API}/public/contact', json=body, headers=hdr).status_code for _ in range(6)]
        print('contact codes', codes)
        assert codes[:5] == [200] * 5
        assert codes[5] == 429


# ---------- auth & RBAC ----------
class TestAuth:
    def test_login_wrong_password(self):
        r = requests.post(f'{API}/auth/login', json={'email': CLIENT[0], 'password': 'nopeWRONG'})
        assert r.status_code == 401 and r.json()['detail']['code'] == 'invalid_credentials'
        login(*CLIENT)  # reset counter

    def test_register_and_lockout(self):
        email = f'test_lock_{uuid.uuid4().hex[:8]}@example.com'
        r = requests.post(f'{API}/auth/register', json={'name': 'TEST_Lock', 'email': email, 'password': 'Passw0rd!x',
                                                        'profile_type': 'student', 'registration_type': 'university'})
        assert r.status_code == 200 and r.json()['user']['role'] == 'client'
        me = requests.get(f'{API}/auth/me', headers=H(r.json()['token']))
        assert me.status_code == 200 and me.json()['email'] == email
        codes = [requests.post(f'{API}/auth/login', json={'email': email, 'password': 'bad'}).status_code for _ in range(5)]
        assert codes == [401, 401, 401, 401, 423]
        r6 = requests.post(f'{API}/auth/login', json={'email': email, 'password': 'Passw0rd!x'})
        assert r6.status_code == 423 and r6.json()['detail']['code'] == 'account_locked'

    def test_google_config(self):
        assert requests.get(f'{API}/auth/config').json()['google_enabled'] is True

    def test_google_bad_session(self):
        assert requests.post(f'{API}/auth/google', json={'session_id': 'madeup'}).status_code == 401

    def test_me_unauth(self):
        assert requests.get(f'{API}/auth/me').status_code == 401

    def test_rbac(self):
        assert requests.get(f'{API}/cms/page').status_code == 401
        assert requests.get(f'{API}/admin/stats').status_code == 401
        ct = login(*CLIENT)
        assert requests.get(f'{API}/cms/page', headers=H(ct)).status_code == 403
        assert requests.get(f'{API}/admin/records/leads', headers=H(ct)).status_code == 403
        assert requests.get(f'{API}/cms-media', headers=H(ct)).status_code == 403
        et = login(*EDITOR)
        assert requests.get(f'{API}/cms/page', headers=H(et)).status_code == 200
        assert requests.get(f'{API}/admin/records/leads', headers=H(et)).status_code == 403


# ---------- CMS draft/preview/publish ----------
class TestCMS:
    def test_page_lifecycle(self, admin_tok):
        sfx = uuid.uuid4().hex[:6]
        draft = {'title': {'fr': f'TEST_Bourses {sfx}', 'en': f'TEST_Scholarships {sfx}'},
                 'slug': {'fr': f'test-bourses-{sfx}', 'en': f'test-scholarships-{sfx}'},
                 'sections': [{'id': 's1', 'type': 'rich_text', 'hidden': False,
                               'data': {'body': {'fr': 'Bonjour FR', 'en': ''}}}]}
        r = requests.post(f'{API}/cms/page', json={'draft': draft}, headers=H(admin_tok))
        assert r.status_code == 200
        pid = r.json()['id']
        try:
            assert r.json()['missing_en'] == 1
            fr_slug, en_slug = f'test-bourses-{sfx}', f'test-scholarships-{sfx}'
            # draft invisible anonymously, even with preview=1
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr'}).status_code == 404
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr', 'preview': 1}).status_code == 404
            ct = login(*CLIENT)
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr', 'preview': 1}, headers=H(ct)).status_code == 404
            # admin preview
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr', 'preview': 1}, headers=H(admin_tok)).status_code == 200
            # publish EN only
            p = requests.post(f'{API}/cms/page/{pid}/publish', json={'langs': ['en']}, headers=H(admin_tok)).json()
            assert p['status'] == {'fr': 'draft', 'en': 'published'}
            en = requests.get(f'{API}/public/page', params={'slug': en_slug, 'lang': 'en'})
            assert en.status_code == 200
            assert en.json()['sections'][0]['data']['body'] == 'Bonjour FR'  # FR fallback for empty EN
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr'}).status_code == 404
            requests.post(f'{API}/cms/page/{pid}/publish', json={'langs': ['fr']}, headers=H(admin_tok))
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr'}).status_code == 200
            # draft change does not leak
            draft['title']['fr'] = 'TEST_CHANGED'
            u = requests.put(f'{API}/cms/page/{pid}', json={'draft': draft}, headers=H(admin_tok)).json()
            assert u['status']['fr'] == 'changed'
            assert requests.get(f'{API}/public/page', params={'slug': fr_slug, 'lang': 'fr'}).json()['title'] != 'TEST_CHANGED'
            # reserved / duplicate slug
            dup = requests.post(f'{API}/cms/page', json={'draft': {'title': {'fr': 'x'}, 'slug': {'fr': fr_slug, 'en': 'zz-' + sfx}}}, headers=H(admin_tok))
            assert dup.status_code == 409
            res = requests.post(f'{API}/cms/page', json={'draft': {'title': {'fr': 'x'}, 'slug': {'fr': 'admin', 'en': 'zz2-' + sfx}}}, headers=H(admin_tok))
            assert res.status_code == 409
        finally:
            d = requests.delete(f'{API}/cms/page/{pid}', headers=H(admin_tok))
            assert d.status_code == 200
        assert requests.get(f'{API}/cms/page/{pid}', headers=H(admin_tok)).status_code == 404

    def test_draft_items_hidden(self, admin_tok):
        r = requests.post(f'{API}/cms/faq', json={'draft': {'question': {'fr': 'TEST_Q?', 'en': ''}, 'answer': {'fr': 'A', 'en': ''}}},
                          headers=H(admin_tok))
        fid = r.json()['id']
        try:
            ids = [x['id'] for x in requests.get(f'{API}/public/items/faq', params={'preview': 1}).json()]
            assert fid not in ids
            ids_admin = [x['id'] for x in requests.get(f'{API}/public/items/faq', params={'preview': 1}, headers=H(admin_tok)).json()]
            assert fid in ids_admin
            assert requests.get(f'{API}/public/items/promotion').status_code == 404
        finally:
            requests.delete(f'{API}/cms/faq/{fid}', headers=H(admin_tok))


# ---------- media ----------
class TestMedia:
    def test_media_rules(self, admin_tok):
        png = (b'\x89PNG\r\n\x1a\n' + b'\x00' * 100)
        r = requests.post(f'{API}/cms-media', files={'file': ('TEST_img.png', png, 'image/png')}, headers=H(admin_tok))
        assert r.status_code == 200
        mid = r.json()['id']
        try:
            a = requests.put(f'{API}/cms-media/{mid}', json={'alt': {'fr': 'TEST alt fr', 'en': 'TEST alt en'}}, headers=H(admin_tok))
            assert a.json()['alt'] == {'fr': 'TEST alt fr', 'en': 'TEST alt en'}
            assert requests.get(BASE_URL + r.json()['url']).status_code == 200
        finally:
            assert requests.delete(f'{API}/cms-media/{mid}', headers=H(admin_tok)).status_code == 200
        exe = requests.post(f'{API}/cms-media', files={'file': ('TEST.exe', b'MZ' * 10, 'application/octet-stream')}, headers=H(admin_tok))
        assert exe.status_code == 400 and exe.json()['detail']['code'] == 'file_type_not_allowed'
        big = requests.post(f'{API}/cms-media', files={'file': ('TEST_big.jpg', b'\x00' * (11 * 1024 * 1024), 'image/jpeg')}, headers=H(admin_tok))
        assert big.status_code == 413, big.status_code
        assert big.json()['detail']['code'] == 'file_too_large'


# ---------- admin records ----------
class TestRecords:
    def test_leads_sources(self, admin_tok):
        items = requests.get(f'{API}/admin/records/leads', params={'per_page': 200}, headers=H(admin_tok)).json()['items']
        assert {'quote', 'booking', 'contact'} <= {i['source'] for i in items}

    def test_emails_have_lang_status(self, admin_tok):
        items = requests.get(f'{API}/admin/records/emails', headers=H(admin_tok)).json()['items']
        assert items and all(i['status'] == 'queued' and i['lang'] in ('fr', 'en') for i in items)
