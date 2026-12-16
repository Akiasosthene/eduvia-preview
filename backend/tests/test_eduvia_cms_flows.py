# Eduvia CMS business flows: destinations (create/publish/archive), price change + automatic promotion, settings branding/contact, EN fallback
import copy
import os
from datetime import date, timedelta

import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f'{BASE_URL}/api'


@pytest.fixture(scope='module')
def H():
    r = requests.post(f'{API}/auth/login', json={'email': 'admin@eduvia.demo', 'password': 'Admin#2026'})
    if r.status_code != 200:
        pytest.skip('admin login failed')
    return {'Authorization': f'Bearer {r.json()["token"]}'}


def pub(H, type_, id_):
    r = requests.post(f'{API}/cms/{type_}/{id_}/publish', json={'langs': ['fr', 'en']}, headers=H)
    assert r.status_code == 200
    return r.json()


class TestDestinationLifecycle:
    def test_create_publish_archive_belgique(self, H):
        draft = {'name': {'fr': 'TEST Belgique', 'en': 'TEST Belgium'}, 'slug': {'fr': 'test-belgique', 'en': 'test-belgium'},
                 'pricing_mode': 'fixed', 'price': 280000,
                 'services': [{'title': {'fr': 'Admissions', 'en': 'Admissions'}}]}
        r = requests.post(f'{API}/cms/destination', json={'draft': draft}, headers=H)
        assert r.status_code == 200
        did = r.json()['id']
        try:
            ids = [d['id'] for d in requests.get(f'{API}/public/pricing').json()['destinations']]
            assert did not in ids  # draft hidden
            pub(H, 'destination', did)
            pr = {d['id']: d for d in requests.get(f'{API}/public/pricing').json()['destinations']}
            assert did in pr and pr[did]['price'] == 280000
            assert did in [d['id'] for d in requests.get(f'{API}/public/items/destination').json()]
            calc = requests.post(f'{API}/public/quote/calculate', json={'destination_id': did}).json()
            assert calc['total'] == 280000
            assert requests.get(f'{API}/public/destination/test-belgium?lang=en').status_code == 200
            a = requests.put(f'{API}/cms/destination/{did}', json={'archived': True}, headers=H)
            assert a.json()['archived'] is True
            assert did not in [d['id'] for d in requests.get(f'{API}/public/pricing').json()['destinations']]
            assert requests.get(f'{API}/public/destination/test-belgique').status_code == 404
            assert requests.post(f'{API}/public/quote/calculate', json={'destination_id': did}).status_code == 404
        finally:
            requests.delete(f'{API}/cms/destination/{did}', headers=H)
            # soft delete only for destinations -> hard remove our test doc via archive (cannot hard delete via API)


class TestPriceAndPromotion:
    def test_france_price_and_auto_promo(self, H):
        dests = requests.get(f'{API}/cms/destination', headers=H).json()
        fr = next(d for d in dests if (d['draft'].get('slug') or {}).get('fr') == 'france')
        orig = copy.deepcopy(fr['draft'])
        new = copy.deepcopy(orig)
        new['price'] = 300000
        today = date.today()
        promo = {'name': {'fr': 'TEST Promo auto', 'en': 'TEST Auto promo'}, 'code': '', 'kind': 'percent', 'value': 10,
                 'valid_from': (today - timedelta(days=1)).isoformat(), 'valid_to': (today + timedelta(days=2)).isoformat(),
                 'active': True}
        pid = None
        try:
            requests.put(f'{API}/cms/destination/{fr["id"]}', json={'draft': new}, headers=H)
            pub(H, 'destination', fr['id'])
            r = requests.post(f'{API}/cms/promotion', json={'draft': promo}, headers=H)
            pid = r.json()['id']
            pub(H, 'promotion', pid)
            p = next(d for d in requests.get(f'{API}/public/pricing').json()['destinations'] if d['id'] == fr['id'])
            assert p['price'] == 300000 and p['from_price'] == 300000 and p['promo_price'] == 270000
            c = requests.post(f'{API}/public/quote/calculate', json={'destination_id': fr['id']}).json()
            assert c['discount'] == 30000 and c['total'] == 270000
            c2 = requests.post(f'{API}/public/quote/calculate', json={'destination_id': fr['id'], 'promo_code': 'BIENVENUE10'}).json()
            assert c2['discount'] == 60000  # both promos stack
            # inactive promo
            promo['active'] = False
            requests.put(f'{API}/cms/promotion/{pid}', json={'draft': promo}, headers=H)
            pub(H, 'promotion', pid)
            c3 = requests.post(f'{API}/public/quote/calculate', json={'destination_id': fr['id']}).json()
            assert c3['discount'] == 0
        finally:
            requests.put(f'{API}/cms/destination/{fr["id"]}', json={'draft': orig}, headers=H)
            pub(H, 'destination', fr['id'])
            if pid:
                requests.delete(f'{API}/cms/promotion/{pid}', headers=H)
        p = next(d for d in requests.get(f'{API}/public/pricing').json()['destinations'] if d['id'] == fr['id'])
        assert p['price'] == 350000


class TestSettings:
    def test_contact_phone_publish(self, H):
        s = requests.get(f'{API}/cms/settings', headers=H).json()
        keys = {x.get('key'): x for x in s}
        print('settings keys', list(keys))
        contact = keys.get('contact')
        assert contact, 'contact settings missing'
        orig = copy.deepcopy(contact['draft'])
        phone_key = next(k for k in orig if 'phone' in k)
        new = copy.deepcopy(orig)
        new[phone_key] = '+225 01 02 03 04 05' if isinstance(orig[phone_key], str) else {'fr': '+225 01 02 03 04 05', 'en': '+225 01 02 03 04 05'}
        try:
            requests.put(f'{API}/cms/settings/{contact["id"]}', json={'draft': new}, headers=H)
            assert requests.get(f'{API}/public/bootstrap').json()['settings']['contact'][phone_key] != '+225 01 02 03 04 05'
            pub(H, 'settings', contact['id'])
            assert requests.get(f'{API}/public/bootstrap').json()['settings']['contact'][phone_key] == '+225 01 02 03 04 05'
        finally:
            requests.put(f'{API}/cms/settings/{contact["id"]}', json={'draft': orig}, headers=H)
            pub(H, 'settings', contact['id'])
