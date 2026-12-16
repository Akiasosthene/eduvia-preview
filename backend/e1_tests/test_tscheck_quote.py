from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def opt(c, name):
    return next(o["id"] for o in c.get("/public/items/option").json() if name.lower() in (o.get("name") or "").lower())
def test_france_quote(c):
    fr = dest_id(c, "france"); pk = c.get("/public/pricing").json()["packages"]
    ess = next(p["id"] for p in pk if p["name"] == "Essentiel")
    inst = next(i["id"] for i in c.get("/public/pricing").json()["installments"] if i["count"] == 3)
    body = {"destination_id": fr, "package_id": ess, "option_ids": [opt(c, "logement")], "installment_id": inst,
            "promo_code": "BIENVENUE10", "lang": "fr", "name": f"tscheck-quote-{uid()}", "email": f"tscheck-{uid()}@ex.com", "phone": "+2250700000000"}
    r = c.post("/public/quotes", json=body); assert r.status_code == 200, r.text
    j = r.json(); calc = j["calculation"]
    assert calc["total"] == 360000 and sum(calc["installment"]["amounts"]) == 360000
    import re; assert re.match(r"EDV-Q-\d{4}-\d{4}$", j["ref"]), j["ref"]
    leads = c.get("/admin/records/leads?source=quote&per_page=200", headers=H("admin")).json()["items"]
    assert any(l["ref"] == j["ref"] for l in leads)
    em = c.get("/admin/records/emails?per_page=200", headers=H("admin")).json()["items"]
    mine = [e for e in em if e.get("to") == body["email"] or body["email"] in str(e)]
    assert mine and mine[0]["lang"] == "fr" and mine[0]["status"] == "queued"
def test_canada_and_validation(c):
    ca = dest_id(c, "canada")
    r = c.post("/public/quotes", json={"destination_id": ca, "name": "tscheck-ca", "email": f"tscheck-{uid()}@ex.com", "phone": "+2250700000000"})
    assert r.status_code == 200 and r.json()["status"] == "quote_requested" and "total" not in r.json()["calculation"]
    r = c.post("/public/quotes", json={"destination_id": ca, "name": "tscheck-bad", "email": "nope", "phone": ""})
    assert r.status_code == 422 and "email" in r.text and "phone" in r.text
