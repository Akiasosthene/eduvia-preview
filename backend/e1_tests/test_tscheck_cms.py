from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def test_page_draft_publish_fallback(c):
    s = uid(); A = H("admin")
    draft = {"slug": {"fr": f"tscheck-bourses-{s}", "en": f"tscheck-scholarships-{s}"}, "title": {"fr": "TS Bourses", "en": "TS Scholarships"},
             "sections": [{"id": "s1", "type": "text", "hidden": False, "data": {"title": {"fr": "Titre FR", "en": ""}}}]}
    r = c.post("/cms/page", json={"draft": draft}, headers=A); assert r.status_code == 200, r.text; pid = r.json()["id"]
    assert c.get("/public/page", params={"slug": f"tscheck-bourses-{s}", "lang": "fr"}).status_code == 404
    assert c.get("/public/page", params={"slug": f"tscheck-bourses-{s}", "lang": "fr", "preview": "1"}).status_code == 404  # anon preview ignored
    assert c.get("/public/page", params={"slug": f"tscheck-bourses-{s}", "lang": "fr", "preview": "1"}, headers=A).status_code == 200
    c.post(f"/cms/page/{pid}/publish", json={"langs": ["en"]}, headers=A)
    en = c.get("/public/page", params={"slug": f"tscheck-scholarships-{s}", "lang": "en"})
    assert en.status_code == 200 and "Titre FR" in en.text  # empty EN falls back to FR
    assert c.get("/public/page", params={"slug": f"tscheck-bourses-{s}", "lang": "fr"}).status_code == 404
    c.delete(f"/cms/page/{pid}", headers=A)
def test_destination_and_promo(c):
    s = uid(); A = H("admin")
    r = c.post("/cms/destination", json={"draft": {"slug": {"fr": f"tscheck-d-{s}", "en": f"tscheck-d-{s}"}, "name": {"fr": f"TS Dest {s}", "en": f"TS Dest {s}"},
               "pricing_mode": "fixed", "price": 200000, "services": []}}, headers=A); assert r.status_code == 200, r.text
    did = r.json()["id"]; c.post(f"/cms/destination/{did}/publish", json={"langs": ["fr", "en"]}, headers=A)
    p = c.post("/cms/promotion", json={"draft": {"name": {"fr": "tscheck", "en": "tscheck"}, "code": "", "kind": "fixed", "value": 20000,
               "valid_from": "2020-01-01", "valid_to": "2099-01-01", "active": True, "destinations": [did]}}, headers=A).json()["id"]
    c.post(f"/cms/promotion/{p}/publish", json={"langs": ["fr", "en"]}, headers=A)
    d = next(x for x in c.get("/public/pricing").json()["destinations"] if x["id"] == did)
    assert d["from_price"] == 200000 and d["promo_price"] == 180000
    c.delete(f"/cms/promotion/{p}", headers=A)
    c.delete(f"/cms/destination/{did}", headers=A)
    assert not any(x["id"] == did for x in c.get("/public/pricing").json()["destinations"])
