from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401

PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000000200015e2d4b5a0000000049454e44ae426082")
def test_media(c):
    A = H("admin")
    r = c.post("/cms-media", files={"file": (f"tscheck-{uid()}.png", PNG, "image/png")}, headers=A); assert r.status_code == 200, r.text
    mid = r.json()["id"]
    assert c.put(f"/cms-media/{mid}", json={"alt": {"fr": "alt fr", "en": "alt en"}}, headers=A).status_code == 200
    assert c.post("/cms-media", files={"file": ("tscheck.exe", b"MZ", "application/octet-stream")}, headers=A).status_code in (400, 415, 422)
    big = PNG + b"0" * (10 * 1024 * 1024 + 10)
    assert c.post("/cms-media", files={"file": ("tscheck-big.png", big, "image/png")}, headers=A).status_code in (400, 413, 422)
    c.delete(f"/cms-media/{mid}", headers=A)
