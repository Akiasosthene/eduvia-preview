from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def test_sitemap_and_openapi(c):
    r = c.get("/sitemap.xml"); assert r.status_code == 200
    assert "/fr/" in r.text and "/en/" in r.text and "/en/pricing" in r.text and "/fr/tarifs" in r.text
    o = c.get("/openapi.json"); assert o.status_code == 200 and "paths" in o.json()
