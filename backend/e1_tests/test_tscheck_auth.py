from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def test_register_login(c):
    e = f"tscheck-{uid()}@ex.com"
    r = c.post("/auth/register", json={"name": "tscheck-user", "email": e, "password": "Tscheck#2026"}); assert r.status_code in (200, 201), r.text
    r = c.post("/auth/login", json={"email": e, "password": "Tscheck#2026"}); assert r.status_code == 200
    r = c.post("/auth/login", json={"email": e, "password": "wrong"}); assert r.status_code == 401
def test_rbac(c):
    for p in ["/cms/page", "/admin/stats", "/cms-media"]:
        assert c.get(p).status_code == 401
        assert c.get(p, headers=H("client")).status_code == 403
    assert c.get("/admin/stats", headers=H("consultant")).status_code == 403
    assert c.get("/cms/page", headers=H("consultant")).status_code == 403
