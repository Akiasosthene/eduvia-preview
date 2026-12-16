import random

from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def test_booking_double(c):
    days = c.get("/public/booking/slots").json()["days"]
    slots = [s for d in days[3:] for s in d["slots"]]
    slot = random.choice(slots)
    b = {"slot": slot, "name": f"tscheck-book-{uid()}", "email": f"tscheck-{uid()}@ex.com", "phone": "+2250700000000", "destination": "France", "channel": "phone"}
    r = c.post("/public/bookings", json=b); assert r.status_code == 200, r.text; assert r.json()["ref"]
    after = [s for d in c.get("/public/booking/slots").json()["days"] for s in d["slots"]]
    assert slot not in after
    r2 = c.post("/public/bookings", json=b); assert r2.status_code == 409
def test_contact_rate_limit():
    ip = f"10.9.{random.randint(0,250)}.{random.randint(1,250)}"
    codes = []
    with httpx.Client(base_url=BASE) as c:
        for i in range(6):
            r = c.post("/public/contact", json={"name": "tscheck-contact", "email": f"tscheck-{uid()}@ex.com", "message": "hi"},
                       headers={"X-Forwarded-For": f"{ip}, 1.1.1.1, 2.2.2.2"})
            codes.append(r.status_code)
    assert codes[:5] == [200]*5 and codes[5] == 429, codes
