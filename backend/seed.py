"""Seed demo + real business data. Run `python seed.py --reset` to wipe and reseed."""
import asyncio
import sys
from pathlib import Path

from starlette.concurrency import run_in_threadpool

from core import db, hash_pw, new_id, now_iso, resolve
from storage import storage

ASSETS = Path(__file__).parent / 'seed_assets'


def T(fr, en):
    return {'fr': fr, 'en': en}


def sec(type_, **data):
    return {'id': new_id(), 'type': type_, 'hidden': False, 'data': data}


USERS = [
    ('admin@eduvia.demo', 'Admin#2026', 'Aminata Admin', 'admin', None),
    ('editor@eduvia.demo', 'Editor#2026', 'Eric Éditeur', 'editor', None),
    ('consultant1@eduvia.demo', 'Consult#2026', 'Fatou Konaté', 'consultant', None),
    ('consultant2@eduvia.demo', 'Consult#2026', 'Yao Kouassi', 'consultant', None),
    ('student@eduvia.demo', 'Client#2026', 'Awa Diallo (étudiante démo)', 'client', 'student'),
    ('worker@eduvia.demo', 'Client#2026', 'Koffi Mensah (travailleur démo)', 'client', 'worker'),
    ('pr@eduvia.demo', 'Client#2026', 'Mariam Traoré (candidate RP démo)', 'client', 'pr'),
]


async def add_media():
    urls = {}
    for f in sorted(ASSETS.iterdir()):
        name = f'seed-{f.name}'
        mime = 'image/png' if f.suffix == '.png' else 'image/jpeg'
        data = f.read_bytes()
        await run_in_threadpool(storage.put, f'public/{name}', data, mime)
        doc = {'_id': new_id(), 'filename': name, 'storage_key': f'public/{name}', 'visibility': 'public',
               'original_name': f.name, 'kind': 'image', 'mime': mime, 'size': len(data),
               'alt': T('Eduvia - ' + f.stem.replace('_', ' '), 'Eduvia - ' + f.stem.replace('_', ' ')),
               'url': f'/api/media/{name}', 'created_at': now_iso()}
        await db.media.insert_one(doc)
        urls[f.stem] = doc['url']
    return urls


async def add(type_, draft, key=None, order=0):
    doc = {'_id': new_id(), 'type': type_, 'key': key, 'draft': draft,
           'published': {'fr': resolve(draft, 'fr'), 'en': resolve(draft, 'en')},
           'published_at': {'fr': now_iso(), 'en': now_iso()}, 'order': order, 'archived': False,
           'created_at': now_iso(), 'updated_at': now_iso()}
    await db.content.insert_one(doc)
    return doc['_id']


DISCLAIMER = T(
    "Eduvia est un cabinet d'accompagnement et de conseil en mobilité internationale. Nous ne garantissons pas l'obtention d'un visa, d'une admission, d'une bourse, d'un emploi ou de la résidence permanente : ces décisions relèvent exclusivement des autorités, établissements et organismes compétents. Les services liés aux permis de travail et à la résidence permanente sont assurés par des professionnels autorisés lorsque la réglementation l'exige.",
    "Eduvia is an international mobility support and advisory firm. We do not guarantee any visa, admission, scholarship, employment or permanent residence outcome: these decisions rest solely with the competent authorities, institutions and bodies. Work permit and permanent residence services are handled by authorized professionals where required by law.")
FEE_NOTICE = T(
    "Les tarifs affichés correspondent aux frais d'assistance Eduvia. Ils n'incluent ni les frais de visa ou de dossier gouvernementaux, ni les frais de scolarité, ni le billet d'avion.",
    "Prices shown are Eduvia assistance fees. They do not include government visa or application fees, tuition fees or flights.")
AUTH_NOTICE = T("Assuré par des professionnels autorisés lorsque requis", "Handled by authorized professionals where required")


def S(fr, en, desc_fr='', desc_en='', authorized=False):
    return {'title': T(fr, en), 'description': T(desc_fr, desc_en), 'authorized': authorized}


DESTINATIONS = [
    dict(code='CA', slug=T('canada', 'canada'), name=T('Canada', 'Canada'), img='dest_canada', mode='quote', price=0,
         tagline=T('Études, carrière et projet de vie', 'Study, career and life plans'),
         summary=T("Universités et collèges reconnus, opportunités professionnelles et accompagnement de bout en bout pour votre projet canadien.",
                   "Renowned universities and colleges, career opportunities and end-to-end support for your Canadian project."),
         services=[S('Études internationales', 'International studies', "Choix du programme et de l'établissement adaptés à votre profil.", 'Choosing the programme and institution that fit your profile.'),
                   S('Admissions universitaires et collégiales', 'University and college admissions', 'Préparation et dépôt de vos demandes d’admission.', 'Preparing and submitting your admission applications.'),
                   S("Assistance pour le permis d'études", 'Study permit assistance', 'Constitution d’un dossier complet et cohérent.', 'Building a complete and consistent application.'),
                   S("Information sur la carrière et l'emploi", 'Career and employment information', 'Repères sur le marché du travail canadien.', 'Insights into the Canadian job market.'),
                   S('Accompagnement au permis de travail', 'Work permit support', 'Orientation vers des professionnels autorisés lorsque requis.', 'Referral to authorized professionals where required.', True),
                   S('Accompagnement à la résidence permanente', 'Permanent residence support', 'Orientation vers des professionnels autorisés lorsque requis.', 'Referral to authorized professionals where required.', True),
                   S('Préparation au départ', 'Pre-departure preparation', 'Logement, budget, démarches avant le voyage.', 'Housing, budget and pre-travel formalities.'),
                   S("Aide à l'installation", 'Settlement assistance', 'Premiers pas à l’arrivée : banque, transport, vie quotidienne.', 'First steps on arrival: banking, transport, daily life.')]),
    dict(code='FR', slug=T('france', 'france'), name=T('France', 'France'), img='dest_france', mode='fixed', price=350000,
         tagline=T('Excellence académique en français', 'Academic excellence in French'),
         summary=T("Universités publiques et écoles privées, procédure Campus France et visa étudiant : nous vous guidons à chaque étape.",
                   "Public universities and private schools, Campus France procedure and student visa: we guide you at every step."),
         services=[S('Études internationales', 'International studies'),
                   S('Admissions universités publiques et privées', 'Public and private university admissions'),
                   S('Orientation académique', 'Academic orientation'),
                   S('Assistance aux démarches administratives', 'Administrative application assistance'),
                   S('Procédure Campus France', 'Campus France procedures'),
                   S('Assistance au visa étudiant', 'Student visa assistance'),
                   S('Logement et préparation au départ', 'Accommodation and departure preparation')]),
    dict(code='IE', slug=T('irlande', 'ireland'), name=T('Irlande', 'Ireland'), img='dest_ireland', mode='fixed', price=400000,
         tagline=T("Étudier en anglais au cœur de l'Europe", 'Study in English at the heart of Europe'),
         summary=T("Programmes d'anglais, universités dynamiques et informations sur l'emploi pendant et après les études.",
                   'English-language programmes, dynamic universities and information on work during and after studies.'),
         services=[S('Études internationales', 'International studies'),
                   S("Programmes de langue anglaise", 'English-language programs'),
                   S('Admissions universitaires', 'University admissions'),
                   S('Recherche et candidature aux bourses', 'Scholarship search and application assistance'),
                   S('Assistance au visa étudiant', 'Student visa assistance'),
                   S("Information sur l'emploi autorisé pendant et après les études", 'Information about eligible employment opportunities during and after studies')]),
    dict(code='CN', slug=T('chine', 'china'), name=T('Chine', 'China'), img='dest_china', mode='quote', price=0,
         tagline=T('Bourses et universités de premier plan', 'Scholarships and leading universities'),
         summary=T("Universités chinoises reconnues et informations sur les bourses gouvernementales et universitaires.",
                   'Recognised Chinese universities and information on government and university scholarships.'),
         services=[S('Études internationales', 'International studies'),
                   S('Admissions universitaires', 'University admissions'),
                   S('Recherche et candidature aux bourses', 'Scholarship search and application assistance'),
                   S('Information sur les bourses du gouvernement chinois et des universités', 'Chinese government and university scholarship information'),
                   S('Assistance au visa étudiant', 'Student visa assistance'),
                   S('Logement et préparation au départ', 'Accommodation and departure preparation')]),
]

SERVICES = [
    ('GraduationCap', T('Placement universitaire', 'University placement'), T("Sélection des établissements, constitution et suivi de vos candidatures jusqu'à l'admission.", 'Selecting institutions, building and tracking your applications through to admission.')),
    ('Briefcase', T('Formations professionnelles courtes', 'Short professional training'), T('Programmes courts et certifiants à l’étranger pour booster votre carrière.', 'Short, certified programmes abroad to boost your career.')),
    ('Compass', T('Orientation et conseil académique', 'Academic orientation & counselling'), T('Un bilan personnalisé pour choisir la bonne filière, le bon pays et le bon budget.', 'A personalised assessment to choose the right field, country and budget.')),
    ('FileText', T('Traduction et préparation des documents', 'Document translation & preparation guidance'), T('Conseils pour réunir, traduire et présenter des pièces conformes.', 'Guidance to gather, translate and present compliant documents.')),
    ('Stamp', T('Assistance visa', 'Visa assistance'), T('Accompagnement à la préparation de votre demande de visa étudiant.', 'Support in preparing your student visa application.')),
    ('Plane', T('Orientation avant le départ', 'Pre-departure orientation'), T('Logement, budget, assurance, codes culturels : partez serein.', 'Housing, budget, insurance, cultural tips: travel with peace of mind.')),
]

FAQS = [
    (T('Eduvia garantit-elle l’obtention du visa ?', 'Does Eduvia guarantee a visa?'),
     T("Non. Nous vous aidons à préparer un dossier solide, mais la décision appartient exclusivement aux autorités consulaires.", 'No. We help you prepare a strong application, but the decision rests solely with the consular authorities.')),
    (T('Que comprennent les frais d’assistance ?', 'What do the assistance fees cover?'),
     T("L'accompagnement Eduvia (orientation, candidatures, préparation du dossier, suivi). Ils n'incluent pas les frais de visa, de scolarité ni le billet d'avion.", "Eduvia's support (orientation, applications, file preparation, follow-up). They do not include visa fees, tuition or flights.")),
    (T('Puis-je payer en plusieurs fois ?', 'Can I pay in instalments?'),
     T('Oui, selon la formule choisie, le paiement peut être échelonné en 2 ou 3 versements.', 'Yes, depending on the package, payment can be split into 2 or 3 instalments.')),
    (T('Comment se déroule la première consultation ?', 'How does the first consultation work?'),
     T("Réservez un créneau en ligne ; un conseiller échange avec vous en agence, par téléphone, WhatsApp ou visioconférence.", 'Book a slot online; an advisor will meet you in person, by phone, WhatsApp or video call.')),
    (T('Accompagnez-vous les travailleurs et les candidats à la résidence permanente ?', 'Do you support workers and permanent residence candidates?'),
     T("Oui, en vous orientant ; les démarches de permis de travail et de résidence permanente sont confiées à des professionnels autorisés lorsque la loi l'exige.", 'Yes, by guiding you; work permit and permanent residence procedures are entrusted to authorized professionals where required by law.')),
    (T('Pourquoi le Canada et la Chine sont-ils « sur devis » ?', 'Why are Canada and China "on quote"?'),
     T('Les parcours y sont très variés ; nous établissons un devis personnalisé après analyse de votre profil.', 'Pathways vary widely; we provide a personalised quote after reviewing your profile.')),
]

TESTIMONIALS = [
    ('Aïcha K.', T('Étudiante en master, France', "Master's student, France"), T("L'équipe m'a guidée pour Campus France et mon logement. Tout était clair et rassurant.", 'The team guided me through Campus France and housing. Everything was clear and reassuring.')),
    ('Serge B.', T('Programme d’anglais, Irlande', 'English programme, Ireland'), T('Un accompagnement sérieux, des réponses rapides sur WhatsApp et un échéancier qui m’a vraiment aidé.', 'Serious support, quick answers on WhatsApp and an instalment plan that really helped.')),
    ('Nadia T.', T('Licence, Chine', "Bachelor's, China"), T("J'ai découvert les bourses disponibles et préparé ma candidature étape par étape.", 'I discovered available scholarships and prepared my application step by step.')),
]

UNIVERSITIES = [
    (T('Universités publiques françaises', 'French public universities'), T('France', 'France'), T('Licences, masters et doctorats reconnus, frais de scolarité encadrés.', 'Recognised bachelor, master and doctoral degrees with regulated tuition.')),
    (T('Écoles de commerce et d’ingénieurs', 'Business and engineering schools'), T('France', 'France'), T('Programmes professionnalisants, souvent avec stages.', 'Career-focused programmes, often including internships.')),
    (T('Universités et instituts technologiques irlandais', 'Irish universities and technological institutes'), T('Irlande', 'Ireland'), T('Enseignement en anglais, campus internationaux.', 'English-taught programmes, international campuses.')),
    (T('Collèges et universités canadiens', 'Canadian colleges and universities'), T('Canada', 'Canada'), T('Diplômes appliqués et universitaires, en français ou en anglais.', 'Applied and university degrees, in French or English.')),
    (T('Universités chinoises', 'Chinese universities'), T('Chine', 'China'), T('Programmes en anglais ou en chinois, nombreuses bourses.', 'Programmes in English or Chinese, many scholarships.')),
]

SCHOLARSHIPS = [
    (T('Bourses du gouvernement chinois', 'Chinese Government Scholarships'), T('Chine', 'China'), T('Licence, master, doctorat', "Bachelor's, master's, PhD"), T('Programmes de bourses publics couvrant tout ou partie des frais. Informations générales, critères fixés par les autorités.', 'Public scholarship programmes covering all or part of costs. General information; criteria set by the authorities.')),
    (T('Bourses d’excellence des universités', 'University excellence scholarships'), T('Plusieurs pays', 'Several countries'), T('Tous niveaux', 'All levels'), T('De nombreux établissements proposent des réductions selon le dossier académique.', 'Many institutions offer fee reductions based on academic record.')),
    (T('Bourses gouvernementales irlandaises', 'Irish government scholarships'), T('Irlande', 'Ireland'), T('Master, doctorat', "Master's, PhD"), T('Programmes compétitifs pour étudiants internationaux. Informations générales.', 'Competitive programmes for international students. General information.')),
]

POSTS = [
    ('guides', T('Bien préparer son dossier Campus France', 'Preparing your Campus France application'), T('campus-france-preparer-son-dossier', 'preparing-campus-france-application'),
     T('Les étapes clés et les erreurs à éviter pour un dossier convaincant.', 'Key steps and mistakes to avoid for a convincing application.'), 'dest_france'),
    ('guides', T('Étudier en Irlande : ce qu’il faut savoir', 'Studying in Ireland: what to know'), T('etudier-en-irlande', 'studying-in-ireland'),
     T('Langue, budget, vie étudiante : notre tour d’horizon.', 'Language, budget, student life: our overview.'), 'dest_ireland'),
    ('news', T('Bourses en Chine : calendrier indicatif', 'Scholarships in China: indicative calendar'), T('bourses-chine-calendrier', 'china-scholarships-calendar'),
     T('Les périodes habituelles de candidature, à vérifier chaque année.', 'Usual application periods, to be checked every year.'), 'dest_china'),
    ('news', T('Réussir son installation au Canada', 'Settling in Canada successfully'), T('installation-au-canada', 'settling-in-canada'),
     T('Logement, banque, transport : nos conseils pour les premières semaines.', 'Housing, banking, transport: tips for your first weeks.'), 'dest_canada'),
]

WEEKLY = [{'day': d, 'start': s, 'end': e} for d in ('mon', 'tue', 'wed', 'thu', 'fri') for s, e in (('09:00', '12:00'), ('14:00', '17:00'))] + [{'day': 'sat', 'start': '09:00', 'end': '12:00'}]


def page(key, slug, title, seo_desc, sections):
    return {'system_key': key, 'slug': slug, 'title': title, 'seo_title': T('', ''), 'seo_description': seo_desc,
            'sections': sections}


def hero(title, subtitle, img, eyebrow=T('', ''), variant='page', cta1=None, cta2=None, stats=None):
    c1, c2 = cta1 or (T('', ''), ''), cta2 or (T('', ''), '')
    return sec('hero', variant=variant, eyebrow=eyebrow, title=title, subtitle=subtitle, image=img,
               cta1_label=c1[0], cta1_target=c1[1], cta2_label=c2[0], cta2_target=c2[1], stats=stats or [])


BOOK = (T('Réserver un appel', 'Book a call'), 'page:booking')
QUOTE = (T('Demander un devis', 'Request a quote'), 'page:quote')


def build_pages(m):
    why = sec('cards', eyebrow=T('Pourquoi Eduvia', 'Why Eduvia'), title=T('Un accompagnement humain, clair et rigoureux', 'Human, clear and rigorous support'),
              subtitle=T('', ''), items=[
                  {'icon': 'Compass', 'title': T('Orientation personnalisée', 'Personalised guidance'), 'text': T('Un conseiller dédié analyse votre profil et vos objectifs.', 'A dedicated advisor reviews your profile and goals.')},
                  {'icon': 'ShieldCheck', 'title': T('Transparence totale', 'Full transparency'), 'text': T('Des frais d’assistance clairs, sans promesse irréaliste.', 'Clear assistance fees, no unrealistic promises.')},
                  {'icon': 'CalendarCheck', 'title': T('Paiement échelonné', 'Instalment payments'), 'text': T('Réglez vos frais en plusieurs versements selon la formule.', 'Pay your fees in instalments depending on the package.')},
                  {'icon': 'MessageCircle', 'title': T('Suivi réactif', 'Responsive follow-up'), 'text': T('Échanges réguliers par téléphone, WhatsApp ou en agence.', 'Regular updates by phone, WhatsApp or in person.')}])
    return [
        page('home', T('', ''), T('Accueil', 'Home'), T("Eduvia accompagne les étudiants, travailleurs et candidats africains dans leurs projets d'études et de mobilité au Canada, en France, en Irlande et en Chine.", 'Eduvia supports African students, workers and candidates with study and mobility projects in Canada, France, Ireland and China.'), [
            hero(T('Chaque voyage, une éducation…', 'Every journey, an education…'),
                 T("Études, formations et mobilité internationale : Eduvia vous accompagne de l'orientation jusqu'au départ vers le Canada, la France, l'Irlande et la Chine.",
                   'Studies, training and international mobility: Eduvia guides you from orientation to departure for Canada, France, Ireland and China.'),
                 m['hero_students'], T('Agence de mobilité internationale', 'International mobility agency'), 'home', BOOK, QUOTE,
                 [{'value': '4', 'label': T('destinations', 'destinations')}, {'value': '2–3', 'label': T('versements possibles', 'possible instalments')},
                  {'value': 'FR | EN', 'label': T('accompagnement bilingue', 'bilingual support')}, {'value': '7j/7', 'label': T('réponse WhatsApp', 'WhatsApp replies')}]),
            sec('destinations', eyebrow=T('Destinations', 'Destinations'), title=T('Où voulez-vous étudier ?', 'Where do you want to study?'), subtitle=T('Quatre pays, des parcours sur mesure.', 'Four countries, tailored pathways.')),
            sec('services', eyebrow=T('Nos services', 'Our services'), title=T('Tout votre projet, un seul interlocuteur', 'Your whole project, one point of contact'), subtitle=T('', '')),
            why,
            sec('pricing', eyebrow=T('Tarifs', 'Pricing'), title=T('Des frais d’assistance clairs', 'Clear assistance fees'), subtitle=T('Payables en plusieurs versements.', 'Payable in instalments.'), show_packages=False),
            sec('testimonials', eyebrow=T('Témoignages', 'Testimonials'), title=T('Ils ont préparé leur départ avec nous', 'They prepared their departure with us'), subtitle=T('Témoignages fictifs, à titre d’illustration.', 'Fictional testimonials, for illustration only.')),
            sec('booking', eyebrow=T('Réserver un appel', 'Book a call'), title=T('Vous avez des questions ? Parlons-en.', 'Have questions? Let’s talk.'), text=T('Planifiez un appel personnalisé avec un conseiller Eduvia pour discuter de votre projet.', 'Schedule a personalised call with an Eduvia advisor to discuss your project.'), image=m['consultation']),
            sec('faq', eyebrow=T('FAQ', 'FAQ'), title=T('Questions fréquentes', 'Frequently asked questions'), limit=4),
            sec('blog_teaser', eyebrow=T('Blog', 'Blog'), title=T('Conseils et actualités', 'Tips and news'), limit=3),
            sec('cta', title=T('Prêt à faire le premier pas ?', 'Ready to take the first step?'), text=T('Obtenez votre devis en ligne en moins de 2 minutes.', 'Get your online quote in under 2 minutes.'), cta1_label=QUOTE[0], cta1_target=QUOTE[1], cta2_label=T('Créer mon compte', 'Create my account'), cta2_target='route:register'),
        ]),
        page('about', T('a-propos', 'about'), T('À propos', 'About'), T('Découvrez Eduvia, sa mission et sa vision.', 'Discover Eduvia, its mission and vision.'), [
            hero(T('À propos d’Eduvia', 'About Eduvia'), T('Chaque voyage, une éducation…', 'Every journey, an education…'), m['graduation']),
            sec('image_text', eyebrow=T('Notre histoire', 'Our story'), title=T('Rendre la mobilité internationale accessible', 'Making international mobility accessible'),
                body=T("Eduvia est née d'une conviction : chaque jeune Africain doit pouvoir accéder à une éducation internationale de qualité avec un accompagnement honnête et professionnel.\n\nNous aidons étudiants, travailleurs et candidats à construire un projet réaliste, à préparer des dossiers solides et à partir sereinement.",
                       'Eduvia was born from a conviction: every young African should be able to access quality international education with honest, professional support.\n\nWe help students, workers and candidates build realistic plans, prepare strong applications and travel with confidence.'),
                image=m['consultation'], image_side='right', cta_label=BOOK[0], cta_target=BOOK[1]),
            sec('cards', eyebrow=T('Mission & vision', 'Mission & vision'), title=T('Ce qui nous guide', 'What guides us'), subtitle=T('', ''), items=[
                {'icon': 'Target', 'title': T('Mission', 'Mission'), 'text': T('Accompagner chaque projet avec rigueur, transparence et bienveillance.', 'Support every project with rigour, transparency and care.')},
                {'icon': 'Eye', 'title': T('Vision', 'Vision'), 'text': T('Devenir la référence de la mobilité éducative en Afrique de l’Ouest.', 'Become the benchmark for educational mobility in West Africa.')},
                {'icon': 'HeartHandshake', 'title': T('Valeurs', 'Values'), 'text': T('Honnêteté, excellence, proximité.', 'Honesty, excellence, closeness.')}]),
            sec('cta', title=T('Parlons de votre projet', "Let's talk about your project"), text=T('', ''), cta1_label=BOOK[0], cta1_target=BOOK[1], cta2_label=QUOTE[0], cta2_target=QUOTE[1]),
        ]),
        page('services', T('services', 'services'), T('Services', 'Services'), T("Placement universitaire, formations courtes, orientation, visa et préparation au départ.", 'University placement, short training, orientation, visa and pre-departure support.'), [
            hero(T('Nos services', 'Our services'), T('Un accompagnement complet, de l’orientation à l’installation.', 'Complete support, from orientation to settling in.'), m['training']),
            sec('services', eyebrow=T('Services', 'Services'), title=T('Ce que nous faisons pour vous', 'What we do for you'), subtitle=T('', '')),
            sec('cards', eyebrow=T('Méthode', 'Method'), title=T('Votre parcours en 4 étapes', 'Your journey in 4 steps'), subtitle=T('', ''), items=[
                {'icon': 'PhoneCall', 'title': T('1. Consultation', '1. Consultation'), 'text': T('Nous analysons votre profil et vos objectifs.', 'We review your profile and goals.')},
                {'icon': 'ClipboardList', 'title': T('2. Projet', '2. Plan'), 'text': T('Choix du pays, des établissements et du budget.', 'Choosing the country, institutions and budget.')},
                {'icon': 'FileCheck', 'title': T('3. Dossiers', '3. Applications'), 'text': T('Candidatures, documents et préparation du visa.', 'Applications, documents and visa preparation.')},
                {'icon': 'Plane', 'title': T('4. Départ', '4. Departure'), 'text': T('Logement, voyage et premiers pas sur place.', 'Housing, travel and first steps abroad.')}]),
            sec('image_text', eyebrow=T('Formations courtes', 'Short training'), title=T('Formations professionnelles courtes', 'Short professional training'),
                body=T('Vous êtes professionnel ? Nous identifions des formations certifiantes courtes à l’étranger adaptées à votre secteur.', 'Are you a professional? We identify short certified training abroad suited to your sector.'),
                image=m['training'], image_side='left', cta_label=T('S’inscrire', 'Register'), cta_target='route:register'),
            sec('cta', title=T('Besoin d’un conseil ?', 'Need advice?'), text=T('', ''), cta1_label=BOOK[0], cta1_target=BOOK[1], cta2_label=QUOTE[0], cta2_target=QUOTE[1]),
        ]),
        page('destinations', T('destinations', 'destinations'), T('Destinations', 'Destinations'), T('Étudier au Canada, en France, en Irlande ou en Chine avec Eduvia.', 'Study in Canada, France, Ireland or China with Eduvia.'), [
            hero(T('Nos destinations', 'Our destinations'), T('Choisissez le pays qui correspond à votre projet.', 'Choose the country that fits your project.'), m['dest_france']),
            sec('destinations', eyebrow=T('', ''), title=T('Quatre destinations, un accompagnement sur mesure', 'Four destinations, tailored support'), subtitle=T('', '')),
            sec('universities', title=T('Types d’établissements', 'Types of institutions'), subtitle=T('Informations générales, sans partenariat revendiqué.', 'General information, no partnership claimed.')),
            sec('scholarships', title=T('Bourses à connaître', 'Scholarships to know'), subtitle=T('Informations générales ; les critères sont fixés par chaque organisme.', 'General information; criteria are set by each body.')),
        ]),
        page('pricing', T('tarifs', 'pricing'), T('Tarifs', 'Pricing'), T("Frais d'assistance Eduvia par destination, avec paiement échelonné.", 'Eduvia assistance fees by destination, with instalment payments.'), [
            hero(T('Nos tarifs', 'Our pricing'), T('Des frais d’assistance transparents, payables en plusieurs fois.', 'Transparent assistance fees, payable in instalments.'), m['graduation']),
            sec('pricing', eyebrow=T('', ''), title=T('Frais d’assistance par destination', 'Assistance fees by destination'), subtitle=T('', ''), show_packages=True),
            sec('cta', title=T('Un devis précis en 2 minutes', 'An accurate quote in 2 minutes'), text=T('', ''), cta1_label=QUOTE[0], cta1_target=QUOTE[1], cta2_label=BOOK[0], cta2_target=BOOK[1]),
        ]),
        page('quote', T('devis', 'quote'), T('Devis en ligne', 'Online quote'), T('Calculez vos frais d’assistance Eduvia en ligne.', 'Calculate your Eduvia assistance fees online.'), [
            hero(T('Obtenez votre devis', 'Get your quote'), T('Choisissez votre destination, votre formule et vos options.', 'Choose your destination, package and options.'), m['hero_students']),
            sec('quote', title=T('Calculateur de devis', 'Quote calculator'), text=T('', '')),
        ]),
        page('booking', T('reserver-un-appel', 'book-a-call'), T('Réserver un appel', 'Book a call'), T('Réservez une consultation avec un conseiller Eduvia.', 'Book a consultation with an Eduvia advisor.'), [
            hero(T('Réserver une consultation', 'Book a consultation'), T('En agence, par téléphone, WhatsApp ou visioconférence.', 'In person, by phone, WhatsApp or video call.'), m['consultation']),
            sec('booking', eyebrow=T('', ''), title=T('Choisissez votre créneau', 'Choose your slot'), text=T('Horaires affichés en heure d’Abidjan (GMT).', 'Times shown in Abidjan time (GMT).'), image=''),
        ]),
        page('faq', T('faq', 'faq'), T('FAQ', 'FAQ'), T('Réponses aux questions fréquentes sur Eduvia.', 'Answers to frequently asked questions about Eduvia.'), [
            hero(T('Questions fréquentes', 'Frequently asked questions'), T('', ''), m['graduation']),
            sec('faq', eyebrow=T('', ''), title=T('Tout savoir', 'Everything you need to know'), limit=0),
            sec('cta', title=T('Vous ne trouvez pas votre réponse ?', "Can't find your answer?"), text=T('', ''), cta1_label=BOOK[0], cta1_target=BOOK[1], cta2_label=T('Nous contacter', 'Contact us'), cta2_target='page:contact'),
        ]),
        page('contact', T('contact', 'contact'), T('Contact', 'Contact'), T('Contactez Eduvia par téléphone, WhatsApp ou via le formulaire.', 'Contact Eduvia by phone, WhatsApp or through the form.'), [
            hero(T('Contactez-nous', 'Contact us'), T('Nous vous répondons rapidement.', 'We reply quickly.'), m['consultation']),
            sec('contact_form', title=T('Écrivez-nous', 'Write to us'), text=T('', '')),
        ]),
        page('blog', T('blog', 'blog'), T('Blog', 'Blog'), T('Conseils et actualités sur les études à l’étranger.', 'Tips and news about studying abroad.'), [
            hero(T('Blog & actualités', 'Blog & news'), T('', ''), m['graduation']),
            sec('blog_list', title=T('', '')),
        ]),
        page('legal', T('mentions-legales', 'legal-notice'), T('Mentions légales', 'Legal notice'), T('Mentions légales du site Eduvia.', 'Eduvia website legal notice.'), [
            sec('rich_text', title=T('Mentions légales', 'Legal notice'), body=T("## Éditeur\nLe site est édité par Eduvia. Les informations relatives à l'entité éditrice seront complétées par l'administrateur.\n\n## Hébergement\nLe site est hébergé sur un serveur privé virtuel.\n\n## Propriété intellectuelle\nL'ensemble des contenus du site est protégé. Toute reproduction sans autorisation est interdite.",
                                                                                         "## Publisher\nThis website is published by Eduvia. Details of the publishing entity will be completed by the administrator.\n\n## Hosting\nThe website is hosted on a virtual private server.\n\n## Intellectual property\nAll content on this website is protected. Any reproduction without permission is prohibited."))]),
        page('privacy', T('confidentialite', 'privacy-policy'), T('Politique de confidentialité', 'Privacy policy'), T('Comment Eduvia protège vos données.', 'How Eduvia protects your data.'), [
            sec('rich_text', title=T('Politique de confidentialité', 'Privacy policy'), body=T("Nous collectons uniquement les données nécessaires au traitement de vos demandes (devis, rendez-vous, contact, compte).\n\nVos données ne sont jamais vendues. Vous pouvez demander l'accès, la rectification ou la suppression de vos données en nous contactant.",
                                                                                                    'We only collect the data needed to process your requests (quotes, appointments, contact, account).\n\nYour data is never sold. You may request access, correction or deletion of your data by contacting us.'))]),
        page('terms', T('cgv', 'terms'), T('Conditions générales de vente', 'Terms and conditions'), T('Conditions générales de vente Eduvia.', 'Eduvia terms and conditions.'), [
            sec('rich_text', title=T('Conditions générales de vente', 'Terms and conditions'), body=T("Les prestations d'Eduvia sont des services d'accompagnement et de conseil. Les frais d'assistance ne comprennent pas les frais de visa, de scolarité ni de transport.\n\nEduvia est tenue à une obligation de moyens et ne garantit aucun résultat (visa, admission, bourse, emploi, résidence permanente).",
                                                                                                           "Eduvia provides support and advisory services. Assistance fees do not include visa, tuition or travel costs.\n\nEduvia has an obligation of means and does not guarantee any outcome (visa, admission, scholarship, employment, permanent residence)."))]),
    ]


async def seed_all():
    m = await add_media()
    for (email, pw, name, role, ptype) in USERS:
        await db.users.insert_one({'_id': new_id(), 'email': email, 'name': name, 'phone': '', 'password_hash': hash_pw(pw),
                                   'role': role, 'active': True, 'lang': 'fr', 'profile_type': ptype,
                                   'registration_type': 'university' if ptype == 'student' else None,
                                   'auth_provider': 'password', 'failed_attempts': 0, 'locked_until': None, 'created_at': now_iso()})
    await add('settings', {'site_name': 'Eduvia', 'logo': m['logo'], 'favicon': m['favicon'], 'color_primary': '#0D47A1',
                           'color_secondary': '#29B6F6', 'color_accent': '#F57C20', 'font_heading': 'Montserrat',
                           'font_body': 'Plus Jakarta Sans', 'slogan': T('Chaque voyage, une éducation…', 'Every journey, an education…')}, 'branding', 1)
    await add('settings', {'phone': '+225 07 89 80 67 02', 'whatsapp': '+225 07 48 747 678', 'whatsapp_number': '2250748747678',
                           'email': '', 'address': T('', ''), 'hours': T('Lun–Ven 9h–17h, Sam 9h–12h (GMT)', 'Mon–Fri 9am–5pm, Sat 9am–12pm (GMT)'),
                           'registration_number': '', 'map_url': ''}, 'contact', 2)
    await add('settings', {'about': T("Eduvia accompagne les étudiants, travailleurs et candidats africains dans leurs projets d'études et de mobilité internationale.",
                                      'Eduvia supports African students, workers and candidates with their international study and mobility projects.'),
                           'disclaimer': DISCLAIMER, 'fee_notice': FEE_NOTICE, 'authorized_notice': AUTH_NOTICE,
                           'copyright': T('© {year} Eduvia. Tous droits réservés.', '© {year} Eduvia. All rights reserved.')}, 'footer', 3)
    await add('settings', {'links': []}, 'social', 4)
    await add('settings', {'default_title': T('Eduvia — Études et mobilité internationale', 'Eduvia — International study and mobility'),
                           'default_description': T("Accompagnement pour étudier au Canada, en France, en Irlande et en Chine.", 'Support to study in Canada, France, Ireland and China.'),
                           'og_image': m['hero_students']}, 'seo', 5)
    await add('settings', {'slot_minutes': 30, 'days_ahead': 30, 'min_notice_hours': 2, 'weekly_hours': WEEKLY, 'blocked_dates': [{'date': '2026-12-25'}, {'date': '2027-01-01'}]}, 'booking', 6)

    dest_ids = {}
    for i, d in enumerate(DESTINATIONS):
        dest_ids[d['code']] = await add('destination', {
            'slug': d['slug'], 'name': d['name'], 'country_code': d['code'], 'tagline': d['tagline'], 'summary': d['summary'],
            'description': T('', ''), 'image': m[d['img']], 'pricing_mode': d['mode'], 'price': d['price'],
            'services': d['services'], 'sections': [], 'seo_title': T('', ''), 'seo_description': d['summary']}, order=i + 1)
    for i, (icon, title, desc) in enumerate(SERVICES):
        await add('service', {'icon': icon, 'title': title, 'description': desc, 'image': ''}, order=i + 1)
    ess = await add('package', {'name': T('Essentiel', 'Essential'), 'description': T('Orientation, admissions et préparation du visa.', 'Orientation, admissions and visa preparation.'),
                                'extra': 0, 'destinations': [], 'featured': False,
                                'features': [{'text': T('Orientation personnalisée', 'Personalised guidance')}, {'text': T('Candidatures (jusqu’à 3)', 'Applications (up to 3)')}, {'text': T('Préparation du dossier visa', 'Visa file preparation')}]}, order=1)
    prem = await add('package', {'name': T('Premium', 'Premium'), 'description': T('L’Essentiel + suivi renforcé jusqu’à l’installation.', 'Essential + enhanced follow-up until settling in.'),
                                 'extra': 150000, 'destinations': [], 'featured': True,
                                 'features': [{'text': T('Tout l’Essentiel', 'Everything in Essential')}, {'text': T('Candidatures illimitées', 'Unlimited applications')}, {'text': T('Préparation entretien', 'Interview preparation')}, {'text': T('Suivi jusqu’à l’arrivée', 'Follow-up until arrival')}]}, order=2)
    await add('option', {'name': T('Logement', 'Accommodation'), 'description': T('Aide à la recherche de logement.', 'Help finding accommodation.'), 'price': 50000, 'destinations': []}, order=1)
    await add('option', {'name': T('Accueil aéroport', 'Airport pickup'), 'description': T('Organisation de l’accueil à l’arrivée.', 'Arrival pickup arrangement.'), 'price': 25000, 'destinations': []}, order=2)
    for n, (fr, en) in enumerate([('Paiement unique', 'Single payment'), ('2 versements', '2 instalments'), ('3 versements', '3 instalments')], 1):
        await add('installment', {'name': T(fr, en), 'count': n, 'packages': [], 'note': T('', '')}, order=n)
    await add('promotion', {'name': T('Bienvenue -10 %', 'Welcome -10%'), 'code': 'BIENVENUE10', 'kind': 'percent', 'value': 10,
                            'valid_from': '2026-01-01', 'valid_to': '2027-12-31', 'active': True, 'destinations': []}, order=1)
    await add('currency', {'code': 'XOF', 'name': T('Franc CFA', 'CFA franc'), 'symbol': 'FCFA', 'rate': 1, 'decimals': 0}, order=1)
    await add('currency', {'code': 'EUR', 'name': T('Euro', 'Euro'), 'symbol': '€', 'rate': 0.0015245, 'decimals': 2}, order=2)
    for i, (name, role, quote) in enumerate(TESTIMONIALS):
        await add('testimonial', {'name': name, 'role': role, 'quote': quote, 'photo': '', 'rating': 5}, order=i + 1)
    for i, (q, a) in enumerate(FAQS):
        await add('faq', {'question': q, 'answer': a}, order=i + 1)
    for i, (name, country, desc) in enumerate(UNIVERSITIES):
        await add('university', {'name': name, 'country': country, 'city': T('', ''), 'description': desc, 'image': '', 'website': ''}, order=i + 1)
    for i, (title, country, level, desc) in enumerate(SCHOLARSHIPS):
        await add('scholarship', {'title': title, 'country': country, 'level': level, 'description': desc, 'link': ''}, order=i + 1)
    cats = {'guides': await add('blog_category', {'name': T('Guides', 'Guides'), 'slug': T('guides', 'guides')}, order=1),
            'news': await add('blog_category', {'name': T('Actualités', 'News'), 'slug': T('actualites', 'news')}, order=2)}
    for i, (cat, title, slug, excerpt, img) in enumerate(POSTS):
        body = T(f"{excerpt['fr']}\n\n## Les points clés\n- Anticipez vos démarches plusieurs mois à l'avance.\n- Rassemblez des documents complets et traduits si nécessaire.\n- Faites-vous accompagner pour éviter les erreurs.\n\n*Article informatif ; vérifiez toujours les informations officielles.*",
                 f"{excerpt['en']}\n\n## Key points\n- Plan your procedures several months ahead.\n- Gather complete documents, translated if needed.\n- Get support to avoid mistakes.\n\n*Informational article; always check official sources.*")
        await add('blog_post', {'title': title, 'slug': slug, 'excerpt': excerpt, 'body': body, 'cover': m[img], 'category': cats[cat],
                                'date': f'2026-1{i % 2}-0{i + 2}', 'author': 'Eduvia'}, order=i + 1)
    for i, p in enumerate(build_pages(m)):
        await add('page', p, order=i + 1)
    dest_children = [{'label': d['name'], 'target': f'destination:{dest_ids[d["code"]]}', 'children': []} for d in DESTINATIONS]
    await add('menu', {'items': [
        {'label': T('Accueil', 'Home'), 'target': 'page:home', 'children': []},
        {'label': T('À propos', 'About'), 'target': 'page:about', 'children': []},
        {'label': T('Services', 'Services'), 'target': 'page:services', 'children': []},
        {'label': T('Destinations', 'Destinations'), 'target': 'page:destinations', 'children': dest_children},
        {'label': T('Tarifs', 'Pricing'), 'target': 'page:pricing', 'children': []},
        {'label': T('Devis', 'Quote'), 'target': 'page:quote', 'children': []},
        {'label': T('Blog', 'Blog'), 'target': 'page:blog', 'children': []},
        {'label': T('Contact', 'Contact'), 'target': 'page:contact', 'children': []},
    ]}, 'main', 1)
    await add('menu', {'items': [
        {'label': T('Mentions légales', 'Legal notice'), 'target': 'page:legal', 'children': []},
        {'label': T('Confidentialité', 'Privacy'), 'target': 'page:privacy', 'children': []},
        {'label': T('CGV', 'Terms'), 'target': 'page:terms', 'children': []},
        {'label': T('FAQ', 'FAQ'), 'target': 'page:faq', 'children': []},
    ]}, 'footer', 2)
    _ = ess, prem


async def ensure_seed_media():
    for f in sorted(ASSETS.iterdir()):
        name = f'seed-{f.name}'
        if not await db.media.find_one({'filename': name}):
            mime = 'image/png' if f.suffix == '.png' else 'image/jpeg'
            data = f.read_bytes()
            await run_in_threadpool(storage.put, f'public/{name}', data, mime)
            await db.media.insert_one({'_id': new_id(), 'filename': name, 'storage_key': f'public/{name}', 'visibility': 'public',
                                       'original_name': f.name, 'kind': 'image', 'mime': mime, 'size': len(data),
                                       'alt': T('Eduvia', 'Eduvia'), 'url': f'/api/media/{name}', 'created_at': now_iso()})


async def seed_if_empty():
    if await db.users.count_documents({}) == 0 and await db.content.count_documents({}) == 0:
        await seed_all()


async def reset():
    for c in ('users', 'content', 'media', 'leads', 'quotes', 'bookings', 'emails', 'messages', 'counters'):
        await db[c].delete_many({})
    await seed_all()


if __name__ == '__main__':
    asyncio.run(reset() if '--reset' in sys.argv else seed_if_empty())
    print('Seed complete')


def _wf(profile, name, stages, docs, authorized):
    return {'name': name, 'profile_type': profile, 'active': True, 'authorized_notice': authorized,
            'stages': [{'key': k, 'name': T(fr, en)} for k, fr, en in stages],
            'documents': [{'key': k, 'name': T(fr, en), 'mandatory': m, 'accepted': 'pdf,jpg,png,docx'} for k, fr, en, m in docs],
            'form_fields': [{'key': 'education_level', 'label': T("Niveau d'études", 'Education level'), 'kind': 'text', 'required': True},
                            {'key': 'program', 'label': T('Programme souhaité', 'Desired programme'), 'kind': 'text', 'required': True},
                            {'key': 'start_date', 'label': T('Rentrée souhaitée', 'Desired start date'), 'kind': 'date', 'required': False},
                            {'key': 'notes', 'label': T('Informations complémentaires', 'Additional information'), 'kind': 'textarea', 'required': False}]}


PROFILE_S = ('profile', 'Profil', 'Profile')
DOCS_S = ('documents', 'Documents', 'Documents')
DONE_S = ('completed', 'Terminé', 'Completed')
BASE_DOCS = [('passport', 'Passeport', 'Passport', True), ('photo', "Photo d'identité", 'ID photo', True)]


async def ensure_phase2():
    if not await db.content.find_one({'type': 'workflow'}):
        await add('workflow', _wf('student', T('Parcours étudiant', 'Student pathway'), [
            PROFILE_S, DOCS_S, ('admission', 'Admission', 'Admission'), ('visa', 'Visa', 'Visa'),
            ('predeparture', 'Pré-départ', 'Pre-departure'), DONE_S],
            BASE_DOCS + [('transcripts', 'Relevés de notes', 'Transcripts', True), ('diploma', 'Dernier diplôme', 'Latest diploma', True),
                         ('cv', 'CV', 'CV', False)], False), order=1)
        await add('workflow', _wf('worker', T('Parcours travailleur', 'Worker pathway'), [
            PROFILE_S, DOCS_S, ('eligibility', "Étude d'éligibilité", 'Eligibility review'),
            ('work_permit', 'Dossier de permis de travail', 'Work permit file'), ('decision', 'Décision', 'Decision'), DONE_S],
            BASE_DOCS + [('cv', 'CV', 'CV', True), ('experience', "Attestations d'emploi", 'Employment letters', True)], True), order=2)
        await add('workflow', _wf('pr', T('Parcours résidence permanente', 'Permanent residence pathway'), [
            PROFILE_S, DOCS_S, ('eligibility', "Étude d'éligibilité", 'Eligibility review'),
            ('pr_file', 'Dossier de résidence permanente', 'PR file'), ('decision', 'Décision', 'Decision'), DONE_S],
            BASE_DOCS + [('language', 'Résultats de test de langue', 'Language test results', True),
                         ('diploma', 'Diplômes', 'Diplomas', True)], True), order=3)
    if not await db.content.find_one({'type': 'settings', 'key': 'payment'}):
        await add('settings', {'instructions': T(
            "## Modes de paiement\n- **Espèces** : en agence, contre reçu.\n- **Virement bancaire** : coordonnées communiquées par votre conseiller.\n- **Mobile Money** : numéro communiqué par votre conseiller.\n\nIndiquez toujours la référence de votre facture. Aucun paiement en ligne n'est demandé sur ce site.",
            "## Payment methods\n- **Cash**: at our office, against a receipt.\n- **Bank transfer**: details provided by your advisor.\n- **Mobile Money**: number provided by your advisor.\n\nAlways quote your invoice reference. No online payment is requested on this website.")}, 'payment', 7)
