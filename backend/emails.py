import asyncio
import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from core import db, new_id, now_iso

log = logging.getLogger('emails')

TEMPLATES = {
    'quote': {
        'fr': ('Votre devis Eduvia {ref}',
               'Bonjour {name},\n\nMerci pour votre demande de devis pour la destination {destination}.\n'
               'Référence : {ref}\nMontant estimé des frais d\'assistance : {total}\n{installments}\n\n'
               'Un conseiller Eduvia vous contactera rapidement.\n\n'
               'Les montants indiqués sont des frais d\'assistance Eduvia ; ils n\'incluent ni les frais de visa ni les frais de scolarité.\n\n'
               'Eduvia — Chaque voyage, une éducation…'),
        'en': ('Your Eduvia quote {ref}',
               'Hello {name},\n\nThank you for your quote request for {destination}.\n'
               'Reference: {ref}\nEstimated assistance fees: {total}\n{installments}\n\n'
               'An Eduvia advisor will contact you shortly.\n\n'
               'Amounts shown are Eduvia assistance fees; they do not include visa fees or tuition.\n\n'
               'Eduvia — Every journey, an education…'),
    },
    'quote_requested': {
        'fr': ('Votre demande de devis Eduvia {ref}',
               'Bonjour {name},\n\nNous avons bien reçu votre demande de devis pour la destination {destination}.\n'
               'Référence : {ref}\n\nUn conseiller Eduvia préparera un devis personnalisé et vous contactera rapidement.\n\n'
               'Eduvia — Chaque voyage, une éducation…'),
        'en': ('Your Eduvia quote request {ref}',
               'Hello {name},\n\nWe have received your quote request for {destination}.\n'
               'Reference: {ref}\n\nAn Eduvia advisor will prepare a personalised quote and contact you shortly.\n\n'
               'Eduvia — Every journey, an education…'),
    },
    'booking': {
        'fr': ('Confirmation de votre rendez-vous Eduvia {ref}',
               'Bonjour {name},\n\nVotre consultation est confirmée.\nRéférence : {ref}\n'
               'Date et heure : {when} (heure d\'Abidjan, GMT)\nCanal : {channel}\n\n'
               'À très bientôt,\nEduvia — Chaque voyage, une éducation…'),
        'en': ('Your Eduvia appointment is confirmed {ref}',
               'Hello {name},\n\nYour consultation is confirmed.\nReference: {ref}\n'
               'Date and time: {when} (Abidjan time, GMT)\nChannel: {channel}\n\n'
               'See you soon,\nEduvia — Every journey, an education…'),
    },
    'contact': {
        'fr': ('Nous avons bien reçu votre message',
               'Bonjour {name},\n\nMerci de nous avoir contactés. Un conseiller Eduvia vous répondra rapidement.\n\n'
               'Votre message :\n{message}\n\nEduvia — Chaque voyage, une éducation…'),
        'en': ('We have received your message',
               'Hello {name},\n\nThank you for contacting us. An Eduvia advisor will reply shortly.\n\n'
               'Your message:\n{message}\n\nEduvia — Every journey, an education…'),
    },
    'notification': {
        'fr': ('Eduvia — {title}', 'Bonjour {name},\n\n{text}\n\nConnectez-vous à votre espace client pour plus de détails.\n\nEduvia — Chaque voyage, une éducation…'),
        'en': ('Eduvia — {title}', 'Hello {name},\n\n{text}\n\nLog in to your client area for details.\n\nEduvia — Every journey, an education…'),
    },
    'reset': {
        'fr': ('Réinitialisation de votre mot de passe Eduvia', 'Bonjour {name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure, utilisable une seule fois) :\n{link}\n\nSi vous n\'êtes pas à l\'origine de cette demande, ignorez cet e-mail.'),
        'en': ('Reset your Eduvia password', 'Hello {name},\n\nTo choose a new password, open this link (valid for 1 hour, single use):\n{link}\n\nIf you did not request this, ignore this email.'),
    },
    'welcome': {
        'fr': ('Bienvenue chez Eduvia',
               'Bonjour {name},\n\nVotre compte Eduvia a bien été créé. Votre espace client sera bientôt disponible.\n\n'
               'Eduvia — Chaque voyage, une éducation…'),
        'en': ('Welcome to Eduvia',
               'Hello {name},\n\nYour Eduvia account has been created. Your client area will be available soon.\n\n'
               'Eduvia — Every journey, an education…'),
    },
}


def smtp_configured():
    return bool(os.environ.get('SMTP_HOST'))


def _send_smtp(to, subject, body):
    host = os.environ['SMTP_HOST']
    port = int(os.environ.get('SMTP_PORT', '587'))
    user = os.environ.get('SMTP_USER')
    password = os.environ.get('SMTP_PASSWORD')
    sender = os.environ.get('SMTP_FROM') or user
    msg = MIMEMultipart()
    msg['From'], msg['To'], msg['Subject'] = sender, to, subject
    msg.attach(MIMEText(body, 'plain', 'utf-8'))
    if port == 465:
        server = smtplib.SMTP_SSL(host, port, timeout=20)
    else:
        server = smtplib.SMTP(host, port, timeout=20)
        server.starttls()
    with server:
        if user:
            server.login(user, password)
        server.sendmail(sender, [to], msg.as_string())


async def queue_email(to: str, lang: str, kind: str, ctx: dict):
    lang = lang if lang in ('fr', 'en') else 'fr'
    subject_t, body_t = TEMPLATES[kind][lang]
    doc = {'_id': new_id(), 'to': to, 'lang': lang, 'kind': kind,
           'subject': subject_t.format(**ctx), 'body': body_t.format(**ctx),
           'status': 'queued', 'error': None, 'created_at': now_iso(), 'sent_at': None}
    await db.emails.insert_one(doc)
    if smtp_configured():
        asyncio.create_task(_deliver(doc))
    return doc['_id']


async def _deliver(doc):
    try:
        await asyncio.to_thread(_send_smtp, doc['to'], doc['subject'], doc['body'])
        await db.emails.update_one({'_id': doc['_id']}, {'$set': {'status': 'sent', 'sent_at': now_iso()}})
    except Exception as exc:  # SMTP errors of any kind are recorded on the email
        log.warning('SMTP send failed: %s', exc)
        await db.emails.update_one({'_id': doc['_id']}, {'$set': {'status': 'failed', 'error': str(exc)}})
