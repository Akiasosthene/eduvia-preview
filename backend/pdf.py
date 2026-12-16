from io import BytesIO
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

LOGO = Path(__file__).parent / 'seed_assets' / 'logo.png'
BLUE, SKY, ORANGE = colors.HexColor('#0D47A1'), colors.HexColor('#E1F5FE'), colors.HexColor('#F57C20')
L = {
    'fr': {'quote': 'DEVIS', 'invoice': 'FACTURE', 'ref': 'Référence', 'date': 'Date', 'client': 'Client', 'item': 'Désignation',
           'amount': 'Montant', 'total': 'Total', 'installments': 'Échéancier', 'n': 'Versement', 'due': 'Échéance', 'paid': 'Payé',
           'remaining': 'Reste', 'valid': 'Valable jusqu’au', 'status': 'Statut', 'payments': 'Paiements reçus', 'method': 'Mode'},
    'en': {'quote': 'QUOTE', 'invoice': 'INVOICE', 'ref': 'Reference', 'date': 'Date', 'client': 'Client', 'item': 'Description',
           'amount': 'Amount', 'total': 'Total', 'installments': 'Instalment schedule', 'n': 'Instalment', 'due': 'Due date', 'paid': 'Paid',
           'remaining': 'Remaining', 'valid': 'Valid until', 'status': 'Status', 'payments': 'Payments received', 'method': 'Method'},
}


def xof(n):
    return f'{int(n or 0):,}'.replace(',', ' ') + ' FCFA'


def _table(rows, widths, head=True):
    t = Table(rows, colWidths=widths)
    style = [('FONT', (0, 0), (-1, -1), 'Helvetica', 9), ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#CBD5E1')),
             ('ALIGN', (-1, 0), (-1, -1), 'RIGHT'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('PADDING', (0, 0), (-1, -1), 5)]
    if head:
        style += [('BACKGROUND', (0, 0), (-1, 0), BLUE), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white), ('FONT', (0, 0), (-1, 0), 'Helvetica-Bold', 9)]
    t.setStyle(TableStyle(style))
    return t


def build_pdf(kind: str, lang: str, doc: dict, lines: list, schedule: list, footer: dict, status_label: str = '', payments=None):
    t = L[lang]
    buf = BytesIO()
    pdf = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=15 * mm, bottomMargin=15 * mm)
    ss = getSampleStyleSheet()
    small = ParagraphStyle('s', parent=ss['Normal'], fontSize=8, textColor=colors.HexColor('#475569'), leading=10)
    h = ParagraphStyle('h', parent=ss['Title'], textColor=BLUE, alignment=2, fontSize=20)
    logo = Image(str(LOGO), width=55 * mm, height=16 * mm)
    story = [Table([[logo, Paragraph(t[kind], h)]], colWidths=[90 * mm, 84 * mm]), Spacer(1, 6 * mm)]
    meta = [[t['ref'], doc['ref']], [t['date'], doc['date']], [t['client'], doc['client']]]
    if doc.get('valid_until'):
        meta.append([t['valid'], doc['valid_until']])
    if status_label:
        meta.append([t['status'], status_label])
    story += [_table(meta, [40 * mm, 134 * mm], head=False), Spacer(1, 6 * mm)]
    rows = [[t['item'], t['amount']]] + [[Paragraph(n, ss['Normal']), xof(a)] for n, a in lines] + [[t['total'], xof(doc['total'])]]
    tb = _table(rows, [134 * mm, 40 * mm])
    tb.setStyle(TableStyle([('FONT', (0, -1), (-1, -1), 'Helvetica-Bold', 10), ('BACKGROUND', (0, -1), (-1, -1), SKY)]))
    story += [tb, Spacer(1, 6 * mm)]
    if schedule:
        story.append(Paragraph(f'<b>{t["installments"]}</b>', ss['Normal']))
        has_paid = 'paid' in schedule[0]
        head = [t['n'], t['due'], t['amount']] + ([t['paid'], t['remaining']] if has_paid else [])
        sched = [head] + [[str(s['n']), s.get('due_date', ''), xof(s['amount'])] + ([xof(s['paid']), xof(s['remaining'])] if has_paid else []) for s in schedule]
        story += [_table(sched, [25 * mm, 40 * mm, 37 * mm] + ([36 * mm, 36 * mm] if has_paid else [])), Spacer(1, 6 * mm)]
    if payments:
        story.append(Paragraph(f'<b>{t["payments"]}</b>', ss['Normal']))
        story += [_table([[t['date'], t['method'], t['amount']]] + [[p['date'], p['method'], xof(p['amount'])] for p in payments], [50 * mm, 84 * mm, 40 * mm]), Spacer(1, 6 * mm)]
    for k in ('fee_notice', 'disclaimer'):
        if footer.get(k):
            story += [Paragraph(footer[k], small), Spacer(1, 2 * mm)]
    contact = ' · '.join(x for x in [footer.get('phone'), footer.get('whatsapp') and f'WhatsApp {footer["whatsapp"]}', footer.get('email')] if x)
    story.append(Paragraph(f'<font color="#F57C20"><b>Eduvia</b></font> — {contact}', small))
    pdf.build(story)
    return buf.getvalue()
