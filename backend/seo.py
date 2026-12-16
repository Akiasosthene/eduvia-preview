import time

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from html import escape
import os

from core import LANGS, mediaurl_abs
from public import find_by_slug, settings_map

router = APIRouter(tags=['seo'])
_tpl = {'html': '', 't': 0.0}


async def template():
    if not _tpl['html'] or time.time() - _tpl['t'] > 60:
        async with httpx.AsyncClient(timeout=10) as h:
            r = await h.get(os.environ['SPA_INDEX_URL'], headers={'x-raw-index': '1', 'accept': 'text/html'})
        _tpl.update(html=r.text, t=time.time())
    return _tpl['html']


async def head_for(path: str, base: str):
    parts = [p for p in path.split('?')[0].strip('/').split('/') if p]
    lang = parts[0] if parts and parts[0] in LANGS else 'fr'
    rest = parts[1:] if parts and parts[0] in LANGS else parts
    s = await settings_map(lang, False)
    seo, site = s.get('seo', {}), (s.get('branding') or {}).get('site_name', 'Eduvia')
    title, desc, image, alts = seo.get('default_title') or site, seo.get('default_description') or '', seo.get('og_image'), {}
    try:
        if len(rest) == 2 and rest[0] in ('destinations', 'blog'):
            t = 'destination' if rest[0] == 'destinations' else 'blog_post'
            v = await find_by_slug(t, rest[1], lang, False)
            title = f"{v.get('seo_title') or v.get('name') or v.get('title')} | {site}"
            desc = v.get('seo_description') or v.get('summary') or v.get('excerpt') or desc
            image = v.get('image') or v.get('cover') or image
            alts = {lg: f'/{lg}/{rest[0]}/{sl}' for lg, sl in v['alternates'].items() if sl}
        else:
            v = await find_by_slug('page', '/'.join(rest), lang, False)
            if v.get('system_key') != 'home':
                title = f"{v.get('seo_title') or v.get('title')} | {site}"
            desc = v.get('seo_description') or desc
            alts = {lg: f'/{lg}/{sl}' if sl else f'/{lg}/' for lg, sl in v['alternates'].items() if sl is not None}
    except HTTPException:
        pass
    tags = [f'<title data-rh="true">{escape(title)}</title>',
            f'<meta data-rh="true" name="description" content="{escape(desc)}"/>',
            f'<meta data-rh="true" property="og:title" content="{escape(title)}"/>',
            f'<meta data-rh="true" property="og:description" content="{escape(desc)}"/>']
    if image:
        tags.append(f'<meta data-rh="true" property="og:image" content="{escape(mediaurl_abs(image, base))}"/>')
    for lg, p in alts.items():
        tags.append(f'<link data-rh="true" rel="alternate" hreflang="{lg}" href="{escape(base + p)}"/>')
    if alts:
        tags.append(f'<link data-rh="true" rel="alternate" hreflang="x-default" href="{escape(base + (alts.get("fr") or alts.get("en")))}"/>')
    return lang, ''.join(tags)


@router.get('/api/render', response_class=HTMLResponse, include_in_schema=False)
async def render(path: str = '/', host: str = '', proto: str = 'https'):
    base = f'{proto}://{host}' if host else ''
    lang, head = await head_for(path, base)
    html = await template()
    html = html.replace('<html lang="fr">', f'<html lang="{lang}">', 1)
    html = html.replace('<title>Eduvia</title>', head, 1)
    return HTMLResponse(html)
