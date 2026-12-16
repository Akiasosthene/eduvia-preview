from conftest import BASE, H, dest_id, httpx, uid  # noqa: F401


def test_pricing(c):
    d = {x["slug"]: x for x in c.get("/public/pricing").json()["destinations"]}
    assert d["france"]["price"] == 350000 and d["irlande"]["price"] == 400000
    assert d["canada"]["pricing_mode"] == "quote" and d["chine"]["pricing_mode"] == "quote"
    assert c.get("/public/destination/canada").status_code == 200
