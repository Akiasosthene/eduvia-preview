import uuid

import httpx
import pytest

BASE = "http://localhost:8001/api"
CREDS = {"admin": ("admin@eduvia.demo", "Admin#2026"), "editor": ("editor@eduvia.demo", "Editor#2026"),
         "consultant": ("consultant1@eduvia.demo", "Consult#2026"), "client": ("student@eduvia.demo", "Client#2026")}
_tok = {}
def uid(): return uuid.uuid4().hex[:8]
def token(role):
    if role not in _tok:
        e, p = CREDS[role]
        r = httpx.post(f"{BASE}/auth/login", json={"email": e, "password": p}); r.raise_for_status()
        d = r.json(); _tok[role] = d.get("token") or d.get("access_token")
    return _tok[role]
def H(role): return {"Authorization": f"Bearer {token(role)}"}
@pytest.fixture
def c():
    with httpx.Client(base_url=BASE, timeout=30) as cl: yield cl
def dest_id(c, slug):
    return next(d["id"] for d in c.get("/public/pricing").json()["destinations"] if d["slug"] == slug)
