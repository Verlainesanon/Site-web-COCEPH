// ============================================================
// main.js — Core interactions for COCPEH site
// ============================================================

const API_BASE = window.COCPEH_API_BASE || localStorage.getItem('cocpeh_api_base') || '/api';
const LANG_KEY = 'cocpeh_lang';

// ---- Mode maintenance ----
// Active par le proprietaire depuis l'admin. Les pages restent servies par le
// CDN : c'est donc le navigateur qui les cache derriere une page d'attente.
// Un administrateur connecte (jeton en localStorage) voit toujours le site,
// avec un bandeau de rappel.
const TEXTES_MAINTENANCE = {
  fr: {
    titre: 'Site en maintenance',
    message: 'Nous mettons le site à jour. Il revient très vite, merci de votre patience.',
    contact: 'Une question ? Écrivez-nous :'
  },
  en: {
    titre: 'Site under maintenance',
    message: 'We are updating the site. It will be back very soon. Thank you for your patience.',
    contact: 'Any questions? Write to us:'
  },
  ht: {
    titre: 'Sit la an antretyen',
    message: 'N ap mete sit la ajou. L ap tounen byento, mèsi paske w pran pasyans.',
    contact: 'Ou gen yon kesyon? Ekri nou:'
  }
};

function quandPagePrete(action) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', action, { once: true });
  else action();
}

function afficherPageMaintenance(messagePerso) {
  const langue = localStorage.getItem(LANG_KEY) || 'fr';
  const t = TEXTES_MAINTENANCE[langue] || TEXTES_MAINTENANCE.fr;
  const logo = document.querySelector('[data-org-logo]');
  const email = (document.querySelector('[data-org-email]')?.textContent || '').trim() || 'cocpehorg@gmail.com';

  const page = document.createElement('main');
  page.className = 'page-maintenance';
  page.innerHTML = `
    <div class="page-maintenance-carte">
      <img class="page-maintenance-logo" alt="Logo COCPEH" />
      <p class="page-maintenance-nom">COCPEH</p>
      <h1 class="page-maintenance-titre"></h1>
      <p class="page-maintenance-message"></p>
      <p class="page-maintenance-contact"><span></span> <a></a></p>
    </div>`;
  page.querySelector('img').src = logo ? logo.src : '/images/logo.jpg';
  page.querySelector('h1').textContent = t.titre;
  page.querySelector('.page-maintenance-message').textContent = messagePerso || t.message;
  page.querySelector('.page-maintenance-contact span').textContent = t.contact;
  const lien = page.querySelector('.page-maintenance-contact a');
  lien.href = 'mailto:' + email;
  lien.textContent = email;

  document.body.appendChild(page);
  document.body.classList.add('en-maintenance');
  document.title = `${t.titre} | COCPEH`;
}

function afficherBandeauMaintenanceAdmin() {
  const bandeau = document.createElement('div');
  bandeau.className = 'bandeau-maintenance-admin';
  bandeau.setAttribute('role', 'status');
  bandeau.innerHTML = 'Mode maintenance actif : les visiteurs voient la page de maintenance. <a href="/admin/#maintenance">Gérer</a>';
  document.body.appendChild(bandeau);
}

(async function verifierMaintenance() {
  try {
    const reponse = await fetch(`${API_BASE}/settings/maintenance`, { cache: 'no-store' });
    if (!reponse.ok) return;
    const etat = await reponse.json();
    if (!etat.enabled) return;
    const estAdmin = Boolean(localStorage.getItem('cocpeh_token'));
    quandPagePrete(() => (estAdmin ? afficherBandeauMaintenanceAdmin() : afficherPageMaintenance(etat.message)));
  } catch (err) {
    // API injoignable : on laisse le site s'afficher normalement.
  }
})();

// ---- Navbar Scroll Effect ----
const navbar = document.getElementById('navbar');
if (navbar) {
  let scrollTicking = false;
  const handleScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
    scrollTicking = false;
  };
  // Un seul passage par frame plutot qu'a chaque evenement scroll (qui peut
  // en emettre des dizaines par frame) : evite le a-coups au defilement.
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      requestAnimationFrame(handleScroll);
      scrollTicking = true;
    }
  }, { passive: true });
  handleScroll();
}

// ---- Mobile Menu ----
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobile-menu');

if (hamburger && mobileMenu) {
  hamburger.addEventListener('click', () => {
    const isOpen = mobileMenu.classList.toggle('open');
    hamburger.setAttribute('aria-expanded', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (!hamburger.contains(e.target) && !mobileMenu.contains(e.target)) {
      mobileMenu.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }
  });
}

// ---- Scroll Reveal Observer ----
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('revealed');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

document.querySelectorAll('[data-reveal]').forEach(el => observer.observe(el));

// ---- Animated Number Counter ----
function animateCounter(el) {
  const target = parseInt(el.dataset.target);
  const suffix = el.dataset.suffix || '';
  const duration = 2000;
  const start = performance.now();

  const update = (currentTime) => {
    const elapsed = currentTime - start;
    const progress = Math.min(elapsed / duration, 1);
    // Easing: easeOutExpo
    const eased = 1 - Math.pow(2, -10 * progress);
    const current = Math.round(eased * target);
    el.textContent = current.toLocaleString('fr-FR') + suffix;
    if (progress < 1) requestAnimationFrame(update);
  };

  requestAnimationFrame(update);
}

// Observe stat numbers
const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('[data-target]').forEach(animateCounter);
      counterObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });

const statsSection = document.getElementById('stats');
if (statsSection) counterObserver.observe(statsSection);

// ---- Toast Notifications ----
function showToast(message, type = 'success', duration = 5000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideInRight 0.3s ease reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ---- Generic API Call ----
async function apiPost(endpoint, data) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'API request failed');
  return payload;
}

async function apiGet(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'API request failed');
  return payload;
}

// ---- Newsletter Form (global) ----
const newsletterForm = document.getElementById('newsletter-form');
if (newsletterForm) {
  newsletterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('nl-email')?.value;
    const name = document.getElementById('nl-name')?.value;
    const btn = newsletterForm.querySelector('button[type="submit"]');

    if (!email) {
      showToast('Veuillez entrer votre adresse email.', 'error');
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="loading-spinner"></span> Inscription...';

    try {
      const res = await apiPost('/newsletter', { email, name, lang: getCurrentLang() });
      if (res.success) {
        showToast(res.message, 'success');
        newsletterForm.reset();
      } else {
        showToast(res.error || 'Une erreur est survenue.', 'error');
      }
    } catch {
      showToast('Connexion impossible. Vérifiez votre connexion.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="ph ph-paper-plane-tilt"></i> S\'inscrire';
    }
  });
}

// ---- Active Nav Link Highlight ----
function setActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === path || (path === '/' && link.getAttribute('href') === '/')) {
      link.classList.add('active');
    }
  });
}
setActiveNav();

// ---- Language System ----
const TRANSLATIONS = {
  fr: {
    'nav.home': 'Accueil', 'nav.about': 'À Propos', 'nav.impact': 'Impact',
    'nav.projects': 'Projets', 'nav.involved': "S'Impliquer", 'nav.news': 'Actualités',
    'nav.contact': 'Contact', 'nav.donate': '<i class="ph ph-heart"></i> Faire un Don',
    'hero.label': 'ONG Internationale · Haïti',
    'hero.title': 'Bâtir un Haïti Meilleur Ensemble',
    'hero.subtitle': "COCPEH unit les communautés, les ressources et la solidarité internationale pour créer un changement durable et transformateur en Haïti.",
    'hero.cta1': 'Faire un Don', 'hero.cta2': 'Nous Rejoindre', 'hero.cta3': "Découvrir Notre Impact",
    'stats.beneficiaries': 'Bénéficiaires', 'stats.projects': 'Projets Actifs',
    'stats.years': "Années d'Impact", 'stats.volunteers': 'Volontaires', 'stats.partners': 'Partenaires',
    'mission.label': 'Notre Mission', 'mission.title': "Changer des Vies, Transformer des Communautés",
    'newsletter.title': 'Recevez Nos Actualités',
    'donate_cta.title': "Votre Don Change une Vie Aujourd'hui",
    'projects.hero.title': 'Nos Programmes &amp; Projets',
    'projects.filter.region': 'Région', 'projects.filter.region_all': 'Toutes les régions',
    'projects.filter.theme': 'Thématique', 'projects.filter.theme_all': 'Toutes les thématiques',
    'projects.filter.status': 'Statut', 'projects.filter.status_all': 'Tous les statuts',
    'projects.filter.apply': '<i class="ph ph-funnel"></i> Filtrer', 'projects.filter.reset': '<i class="ph ph-x"></i> Réinitialiser',
    'projects.legend.active': 'Actif', 'projects.legend.completed': 'Complété',
    'projects.load_more': '<i class="ph ph-arrow-down"></i> Voir plus de projets',
    'projects.hero.subtitle': 'Carte interactive de toutes nos interventions en Haïti. Filtrez par région, thématique ou statut.',
    'mission.cta': 'Découvrir notre histoire',
    'mission.p1': "COCPEH — <strong>Collectif des Citoyens Progressistes pour l'Épanouissement et le Développement d'Haïti (COCPEH). Enregistrée au MAST sous le numéro STC-38795.</strong> — est une organisation non gouvernementale dédiée au développement durable humain, social et économique d'Haïti.",
    'mission.p2': "Depuis plus de 12 ans, nous travaillons main dans la main avec les communautés locales, les institutions internationales et le secteur privé pour créer des solutions durables aux défis complexes que traverse Haïti.",
    'mission.pillar1': 'Éducation', 'mission.pillar1desc': 'Accès à une éducation de qualité pour tous',
    'mission.pillar2': 'Santé', 'mission.pillar2desc': 'Soins accessibles à toutes les communautés',
    'mission.pillar3': 'Développement Durable', 'mission.pillar3desc': 'Impact à long terme pour les générations futures',
    'about.hero.title': 'Notre Histoire, Notre Mission',
    'about.hero.subtitle': 'Depuis 2012, COCPEH construit des ponts entre les communautés haïtiennes et la solidarité internationale.',
    'about.identity.label': 'Notre Identité', 'about.identity.title': 'Qui Sommes-Nous ?',
    'about.mission.title': 'Notre Mission', 'about.vision.title': 'Notre Vision',
    'about.val1.title': 'Transparence', 'about.val2.title': 'Partenariat',
    'about.val3.title': 'Durabilité', 'about.val4.title': 'Excellence',
    'donate.hero.title': 'Votre Don Change des Vies',
    'donate.trust1': 'Paiement sécurisé SSL', 'donate.trust2': 'Suivi de don transparent', 'donate.trust3': 'Transparence totale',
    'donate.freq.once': 'Don Unique', 'donate.freq.monthly': '<i class="ph ph-arrows-clockwise"></i> Don Mensuel',
    'donate.form.contact_title': 'Vos coordonnées', 'donate.form.name': 'Prénom &amp; Nom', 'donate.form.email': 'Email *',
    'donate.form.payment_method': 'Méthode de paiement', 'donate.form.stripe': 'Carte bancaire (Stripe)',
    'donate.form.security_note': 'SSL 256-bit · Aucune donnée bancaire stockée',
    'donate.sidebar.impact_title': "L'impact de votre don", 'donate.sidebar.allocation_title': 'Où va votre argent ?',
    'donate.fund.field': 'Projets terrain', 'donate.fund.coordination': 'Coordination', 'donate.fund.communication': 'Communication', 'donate.fund.admin': 'Administration',
    'donate.fund.report': '<i class="ph ph-file-pdf"></i> Rapport financier',
    'donate.security.title': '100% Sécurisé', 'donate.security.ssl': 'Chiffrement SSL 256-bit',
    'donate.security.pci': 'Stripe certifié PCI DSS', 'donate.security.confirm': 'Confirmation de paiement vérifiée',
    'donate.modal.title': 'Merci pour votre générosité !',
    'involved.hero.title': 'Rejoignez Notre Mission',
    'involved.volunteer.title': 'Rejoignez nos équipes sur le terrain', 'involved.volunteer.form_title': 'Formulaire de candidature',
    'involved.volunteer.submit': '<i class="ph ph-paper-plane-tilt"></i> Envoyer ma candidature',
    'involved.partner.title': 'Construisons ensemble', 'involved.partner.form_title': 'Demande de partenariat',
    'involved.partner.submit': '<i class="ph ph-paper-plane-tilt"></i> Soumettre la demande',
    'involved.member.title': 'Devenez Membre COCPEH', 'involved.member.form_title': "Demande d'adhésion",
    'involved.member.submit': '<i class="ph ph-user-plus"></i> Soumettre ma demande',
    'news.hero.title': 'Actualites &amp; Blog', 'news.load_more': "<i class=\"ph ph-arrow-down\"></i> Charger plus d'articles",
    'news.newsletter.title': 'Restez informe de notre impact', 'news.newsletter.submit': "<i class=\"ph ph-paper-plane-tilt\"></i> S'inscrire",
    'contact.hero.title': 'Prenons Contact', 'contact.form.title': 'Envoyez-nous un message',
    'contact.form.submit': '<i class="ph ph-paper-plane-tilt"></i> Envoyer le message',
    'contact.card.address': 'Adresse', 'contact.card.social': 'Réseaux Sociaux', 'contact.card.faq': 'Questions Fréquentes',
    'contact.map_title': 'Nous Localiser',
  },
  en: {
    'nav.home': 'Home', 'nav.about': 'About', 'nav.impact': 'Impact',
    'nav.projects': 'Projects', 'nav.involved': 'Get Involved', 'nav.news': 'News',
    'nav.contact': 'Contact', 'nav.donate': '<i class="ph ph-heart"></i> Donate',
    'hero.label': 'International NGO · Haiti',
    'hero.title': 'Building a Better Haiti Together',
    'hero.subtitle': 'COCPEH unites communities, resources, and international solidarity to create lasting, transformative change in Haiti.',
    'hero.cta1': 'Make a Donation', 'hero.cta2': 'Join Us', 'hero.cta3': 'Discover Our Impact',
    'stats.beneficiaries': 'Beneficiaries', 'stats.projects': 'Active Projects',
    'stats.years': 'Years of Impact', 'stats.volunteers': 'Volunteers', 'stats.partners': 'Partners',
    'mission.label': 'Our Mission', 'mission.title': 'Changing Lives, Transforming Communities',
    'newsletter.title': 'Get Our News',
    'donate_cta.title': 'Your Donation Changes a Life Today',
    'projects.hero.title': 'Our Programs &amp; Projects',
    'projects.filter.region': 'Region', 'projects.filter.region_all': 'All regions',
    'projects.filter.theme': 'Theme', 'projects.filter.theme_all': 'All themes',
    'projects.filter.status': 'Status', 'projects.filter.status_all': 'All statuses',
    'projects.filter.apply': '<i class="ph ph-funnel"></i> Filter', 'projects.filter.reset': '<i class="ph ph-x"></i> Reset',
    'projects.legend.active': 'Active', 'projects.legend.completed': 'Completed',
    'projects.load_more': '<i class="ph ph-arrow-down"></i> Load more projects',
    'projects.hero.subtitle': 'Interactive map of all our interventions in Haiti. Filter by region, theme or status.',
    'mission.cta': 'Discover our story',
    'mission.p1': "COCPEH — <strong>Collectif des Citoyens Progressistes pour l'Épanouissement et le Développement d'Haïti (COCPEH). Registered with MAST under number STC-38795.</strong> — is a non-governmental organization dedicated to Haiti's sustainable human, social and economic development.",
    'mission.p2': "For over 12 years, we have worked hand in hand with local communities, international institutions, and the private sector to create lasting solutions to the complex challenges facing Haiti.",
    'mission.pillar1': 'Education', 'mission.pillar1desc': 'Access to quality education for all',
    'mission.pillar2': 'Health', 'mission.pillar2desc': 'Accessible care for all communities',
    'mission.pillar3': 'Sustainable Development', 'mission.pillar3desc': 'Long-term impact for future generations',
    'about.hero.title': 'Our Story, Our Mission',
    'about.hero.subtitle': 'Since 2012, COCPEH has been building bridges between Haitian communities and international solidarity.',
    'about.identity.label': 'Our Identity', 'about.identity.title': 'Who We Are',
    'about.mission.title': 'Our Mission', 'about.vision.title': 'Our Vision',
    'about.val1.title': 'Transparency', 'about.val2.title': 'Partnership',
    'about.val3.title': 'Sustainability', 'about.val4.title': 'Excellence',
    'donate.hero.title': 'Your Donation Changes Lives',
    'donate.trust1': 'Secure SSL payment', 'donate.trust2': 'Transparent donation tracking', 'donate.trust3': 'Total transparency',
    'donate.freq.once': 'One-Time Gift', 'donate.freq.monthly': '<i class="ph ph-arrows-clockwise"></i> Monthly Gift',
    'donate.form.contact_title': 'Your details', 'donate.form.name': 'First &amp; Last Name', 'donate.form.email': 'Email *',
    'donate.form.payment_method': 'Payment method', 'donate.form.stripe': 'Credit card (Stripe)',
    'donate.form.security_note': 'SSL 256-bit · No banking data stored',
    'donate.sidebar.impact_title': 'The impact of your donation', 'donate.sidebar.allocation_title': 'Where does your money go?',
    'donate.fund.field': 'Field projects', 'donate.fund.coordination': 'Coordination', 'donate.fund.communication': 'Communication', 'donate.fund.admin': 'Administration',
    'donate.fund.report': '<i class="ph ph-file-pdf"></i> Financial report',
    'donate.security.title': '100% Secure', 'donate.security.ssl': '256-bit SSL encryption',
    'donate.security.pci': 'PCI DSS certified Stripe', 'donate.security.confirm': 'Verified payment confirmation',
    'donate.modal.title': 'Thank you for your generosity!',
    'involved.hero.title': 'Join Our Mission',
    'involved.volunteer.title': 'Join our field teams', 'involved.volunteer.form_title': 'Application form',
    'involved.volunteer.submit': '<i class="ph ph-paper-plane-tilt"></i> Send my application',
    'involved.partner.title': "Let's build together", 'involved.partner.form_title': 'Partnership request',
    'involved.partner.submit': '<i class="ph ph-paper-plane-tilt"></i> Submit request',
    'involved.member.title': 'Become a COCPEH Member', 'involved.member.form_title': 'Membership request',
    'involved.member.submit': '<i class="ph ph-user-plus"></i> Submit my request',
    'news.hero.title': 'News &amp; Blog', 'news.load_more': '<i class="ph ph-arrow-down"></i> Load more articles',
    'news.newsletter.title': 'Stay informed of our impact', 'news.newsletter.submit': '<i class="ph ph-paper-plane-tilt"></i> Subscribe',
    'contact.hero.title': "Let's Talk", 'contact.form.title': 'Send us a message',
    'contact.form.submit': '<i class="ph ph-paper-plane-tilt"></i> Send message',
    'contact.card.address': 'Address', 'contact.card.social': 'Social Media', 'contact.card.faq': 'Frequently Asked Questions',
    'contact.map_title': 'Find Us',
  },
  ht: {
    'nav.home': 'Akèy', 'nav.about': 'Sou Nou', 'nav.impact': 'Enpak',
    'nav.projects': 'Pwojè', 'nav.involved': 'Enplike Ou', 'nav.news': 'Nouvèl',
    'nav.contact': 'Kontakte', 'nav.donate': '<i class="ph ph-heart"></i> Fè yon Don',
    'hero.label': 'ONG Entènasyonal · Ayiti',
    'hero.title': 'Bati yon Ayiti Pi Bon Ansanm',
    'hero.subtitle': 'COCPEH ini kominote yo, resous yo ak solidarite entènasyonal pou kreye yon chanjman dirab nan Ayiti.',
    'hero.cta1': 'Fè yon Don', 'hero.cta2': 'Rantre Nan Ekip', 'hero.cta3': 'Dekouvri Enpak Nou',
    'stats.beneficiaries': 'Benefisyè', 'stats.projects': 'Pwojè Aktif',
    'stats.years': 'Ane Enpak', 'stats.volunteers': 'Volontè', 'stats.partners': 'Patnè',
    'mission.label': 'Misyon Nou', 'mission.title': 'Chanje Lavi, Transfòme Kominote',
    'newsletter.title': 'Resevwa Nouvèl Nou',
    'donate_cta.title': 'Don Ou Chanje yon Lavi Jodi a',
    'projects.hero.title': 'Pwogram &amp; Pwojè Nou Yo',
    'projects.filter.region': 'Rejyon', 'projects.filter.region_all': 'Tout rejyon yo',
    'projects.filter.theme': 'Tematik', 'projects.filter.theme_all': 'Tout tematik yo',
    'projects.filter.status': 'Estati', 'projects.filter.status_all': 'Tout estati yo',
    'projects.filter.apply': '<i class="ph ph-funnel"></i> Filtre', 'projects.filter.reset': '<i class="ph ph-x"></i> Reyinisyalize',
    'projects.legend.active': 'Aktif', 'projects.legend.completed': 'Konplete',
    'projects.load_more': '<i class="ph ph-arrow-down"></i> Wè plis pwojè',
    'projects.hero.subtitle': 'Kat entèraktif tout entèvansyon nou yo an Ayiti. Filtre pa rejyon, tematik oswa estati.',
    'mission.cta': 'Dekouvri istwa nou',
    'mission.p1': "COCPEH — <strong>Collectif des Citoyens Progressistes pour l'Épanouissement et le Développement d'Haïti (COCPEH). Anrejistre nan MAST anba nimewo STC-38795.</strong> — se yon òganizasyon non gouvènmantal ki dedye a devlopman dirab imen, sosyal ak ekonomik Ayiti.",
    'mission.p2': "Depi plis pase 12 an, nou travay men nan men ak kominote lokal yo, enstitisyon entènasyonal yo ak sektè prive a pou kreye solisyon dirab pou defi konplèks Ayiti ap fè fas ak yo.",
    'mission.pillar1': 'Edikasyon', 'mission.pillar1desc': 'Aksè a yon edikasyon kalite pou tout moun',
    'mission.pillar2': 'Sante', 'mission.pillar2desc': 'Swen aksesib pou tout kominote yo',
    'mission.pillar3': 'Devlopman Dirab', 'mission.pillar3desc': 'Enpak alontèm pou jenerasyon k ap vini yo',
    'about.hero.title': 'Istwa Nou, Misyon Nou',
    'about.hero.subtitle': 'Depi 2012, COCPEH ap bati pon ant kominote ayisyen yo ak solidarite entènasyonal.',
    'about.identity.label': 'Idantite Nou', 'about.identity.title': 'Ki Moun Nou Ye ?',
    'about.mission.title': 'Misyon Nou', 'about.vision.title': 'Vizyon Nou',
    'about.val1.title': 'Transparans', 'about.val2.title': 'Patenarya',
    'about.val3.title': 'Dirabilite', 'about.val4.title': 'Ekselans',
    'donate.hero.title': 'Don Ou Chanje Lavi',
    'donate.trust1': 'Peman sekirize SSL', 'donate.trust2': 'Swivi don transparan', 'donate.trust3': 'Transparans total',
    'donate.freq.once': 'Don Inik', 'donate.freq.monthly': '<i class="ph ph-arrows-clockwise"></i> Don Chak Mwa',
    'donate.form.contact_title': 'Enfòmasyon ou', 'donate.form.name': 'Non &amp; Siyati', 'donate.form.email': 'Imèl *',
    'donate.form.payment_method': 'Metòd peman', 'donate.form.stripe': 'Kat bankè (Stripe)',
    'donate.form.security_note': 'SSL 256-bit · Pa gen okenn done bankè estoke',
    'donate.sidebar.impact_title': 'Enpak don ou', 'donate.sidebar.allocation_title': 'Ki kote lajan ou ale ?',
    'donate.fund.field': 'Pwojè teren', 'donate.fund.coordination': 'Kowòdinasyon', 'donate.fund.communication': 'Kominikasyon', 'donate.fund.admin': 'Administrasyon',
    'donate.fund.report': '<i class="ph ph-file-pdf"></i> Rapò finansye',
    'donate.security.title': '100% Sekirize', 'donate.security.ssl': 'Chifreman SSL 256-bit',
    'donate.security.pci': 'Stripe sètifye PCI DSS', 'donate.security.confirm': 'Konfimasyon peman verifye',
    'donate.modal.title': 'Mèsi pou jenewozite ou !',
    'involved.hero.title': 'Rantre Nan Misyon Nou',
    'involved.volunteer.title': 'Rantre nan ekip nou yo sou teren', 'involved.volunteer.form_title': 'Fòm kandidati',
    'involved.volunteer.submit': '<i class="ph ph-paper-plane-tilt"></i> Voye kandidati mwen',
    'involved.partner.title': 'Ann bati ansanm', 'involved.partner.form_title': 'Demann patenarya',
    'involved.partner.submit': '<i class="ph ph-paper-plane-tilt"></i> Soumèt demann lan',
    'involved.member.title': 'Vin Manm COCPEH', 'involved.member.form_title': 'Demann adezyon',
    'involved.member.submit': '<i class="ph ph-user-plus"></i> Soumèt demann mwen',
    'news.hero.title': 'Nouvèl &amp; Blog', 'news.load_more': '<i class="ph ph-arrow-down"></i> Chaje plis atik',
    'news.newsletter.title': 'Rete enfòme sou enpak nou', 'news.newsletter.submit': '<i class="ph ph-paper-plane-tilt"></i> Enskri',
    'contact.hero.title': 'Ann Pale', 'contact.form.title': 'Voye yon mesaj ba nou',
    'contact.form.submit': '<i class="ph ph-paper-plane-tilt"></i> Voye mesaj la',
    'contact.card.address': 'Adrès', 'contact.card.social': 'Rezo Sosyal', 'contact.card.faq': 'Kesyon Moun Poze Souvan',
    'contact.map_title': 'Jwenn Nou',
  }
};

// Dictionnaires partages pour le contenu genere dynamiquement en JS (cartes
// projet, modales...) : les valeurs canoniques (departement, theme, statut)
// restent en francais en base de donnees, seul l'affichage se traduit.
window.COCPEH_I18N = {
  departments: {
    fr: { 'Ouest': 'Ouest', 'Nord': 'Nord', 'Nord-Est': 'Nord-Est', 'Nord-Ouest': 'Nord-Ouest', 'Artibonite': 'Artibonite', 'Centre': 'Centre', 'Sud': 'Sud', 'Sud-Est': 'Sud-Est', 'Nippes': 'Nippes', 'Grand-Anse': 'Grand-Anse' },
    en: { 'Ouest': 'West', 'Nord': 'North', 'Nord-Est': 'Northeast', 'Nord-Ouest': 'Northwest', 'Artibonite': 'Artibonite', 'Centre': 'Center', 'Sud': 'South', 'Sud-Est': 'Southeast', 'Nippes': 'Nippes', 'Grand-Anse': "Grand'Anse" },
    ht: { 'Ouest': 'Lwès', 'Nord': 'Nò', 'Nord-Est': 'Nòdès', 'Nord-Ouest': 'Nòdwès', 'Artibonite': 'Latibonit', 'Centre': 'Sant', 'Sud': 'Sid', 'Sud-Est': 'Sidès', 'Nippes': 'Nip', 'Grand-Anse': 'Grandans' }
  },
  themes: {
    fr: { 'Éducation': 'Éducation', 'Eau & Santé': 'Eau & Santé', 'Santé': 'Santé', 'Agriculture': 'Agriculture', 'Logement': 'Logement', 'Jeunesse': 'Jeunesse', 'Économie': 'Économie', 'General': 'Général' },
    en: { 'Éducation': 'Education', 'Eau & Santé': 'Water & Health', 'Santé': 'Health', 'Agriculture': 'Agriculture', 'Logement': 'Housing', 'Jeunesse': 'Youth', 'Économie': 'Economy', 'General': 'General' },
    ht: { 'Éducation': 'Edikasyon', 'Eau & Santé': 'Dlo & Sante', 'Santé': 'Sante', 'Agriculture': 'Agrikilti', 'Logement': 'Lojman', 'Jeunesse': 'Jenès', 'Économie': 'Ekonomi', 'General': 'Jeneral' }
  },
  status: {
    fr: { active: 'Actif', completed: 'Complété' },
    en: { active: 'Active', completed: 'Completed' },
    ht: { active: 'Aktif', completed: 'Konplete' }
  },
  ui: {
    fr: { view_details: 'Voir la fiche', support_project: 'Soutenir ce projet', close: 'Fermer', undefined_region: 'Non Défini', results_count: (n) => `${n} projet(s) trouvé(s)` },
    en: { view_details: 'View details', support_project: 'Support this project', close: 'Close', undefined_region: 'Undefined', results_count: (n) => `${n} project(s) found` },
    ht: { view_details: 'Gade fich la', support_project: 'Sipòte pwojè sa a', close: 'Fèmen', undefined_region: 'San Rejyon', results_count: (n) => `${n} pwojè jwenn` }
  }
};

// ---- Identite du site (logo, coordonnees, reseaux sociaux) ----
// Chargee depuis l'admin (table settings + reseaux sociaux) et appliquee
// aux emplacements marques data-org-*/data-social-links, sans toucher au
// contenu par defaut si rien n'a ete configure (le HTML sert de repli).
async function hydraterIdentiteSite() {
  try {
    const [settings, social] = await Promise.all([
      apiGet('/settings').catch(() => []),
      apiGet('/social').catch(() => [])
    ]);
    // /api/settings renvoie un objet { CLE: valeur } ; on accepte aussi une liste { key, value }.
    const map = Array.isArray(settings)
      ? Object.fromEntries(settings.map((s) => [s.key, s.value]))
      : (settings || {});

    if (map.ORG_LOGO) document.querySelectorAll('[data-org-logo]').forEach((img) => { img.src = map.ORG_LOGO; });
    if (map.ORG_NAME) document.querySelectorAll('[data-org-name]').forEach((el) => { el.textContent = map.ORG_NAME; });
    if (map.ORG_TAGLINE) document.querySelectorAll('[data-org-tagline]').forEach((el) => { el.textContent = map.ORG_TAGLINE; });
    if (map.ORG_ADDRESS) document.querySelectorAll('[data-org-address]').forEach((el) => { el.textContent = map.ORG_ADDRESS; });
    if (map.ORG_EMAIL) document.querySelectorAll('[data-org-email]').forEach((el) => { el.textContent = map.ORG_EMAIL; });
    if (map.ORG_PHONE) document.querySelectorAll('[data-org-phone]').forEach((el) => { el.textContent = map.ORG_PHONE; });

    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const reseaux = Array.isArray(social) ? social : [];
    document.querySelectorAll('[data-social-links]').forEach((host) => {
      if (!reseaux.length) return; // rien de configure : laisse le conteneur vide plutot que de casser la mise en page
      host.innerHTML = reseaux.map((r) => `<a href="${esc(r.url)}" class="social-btn" target="_blank" rel="noopener" aria-label="${esc(r.name)}"><i class="ph ph-${esc(r.icon || 'globe')}"></i></a>`).join('');
    });
  } catch (err) {
    console.warn('Identite du site indisponible :', err.message);
  }
}
document.addEventListener('DOMContentLoaded', hydraterIdentiteSite);

function getCurrentLang() {
  return localStorage.getItem(LANG_KEY) || 'fr';
}

function setLang(lang) {
  localStorage.setItem(LANG_KEY, lang);
  document.documentElement.lang = lang;

  // Update lang buttons
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.toLowerCase() === lang);
  });

  // Apply translations
  const t = TRANSLATIONS[lang] || TRANSLATIONS['fr'];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (t[key]) el.innerHTML = t[key];
  });

  // Les sections pilotees par l'admin se redessinent dans la nouvelle langue.
  window.dispatchEvent(new CustomEvent('cocpeh:langchange', { detail: { lang } }));
}

// Init language
window.setLang = setLang;
window.getCurrentLang = getCurrentLang;
const initLang = getCurrentLang();
if (initLang !== 'fr') setLang(initLang);

// ---- Smooth scroll for anchor links ----
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', (e) => {
    const target = document.querySelector(anchor.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// ---- Fetch dynamic CMS Content ----
async function loadCMSContent() {
  try {
    const res = await apiGet('/content');
    Object.keys(res).forEach(key => {
        // Expand TRANSLATIONS
        TRANSLATIONS['fr'][key] = res[key].fr;
        if(res[key].en) TRANSLATIONS['en'][key] = res[key].en;
        if(res[key].ht) TRANSLATIONS['ht'][key] = res[key].ht;

        // Automatically replace images if matching elements have data-cms-img attribute
        if(res[key].image) {
            const imgEls = document.querySelectorAll(`[data-cms-img="${key}"]`);
            imgEls.forEach(el => {
                if(el.tagName === 'IMG') el.src = res[key].image;
                else el.style.backgroundImage = `url(${res[key].image})`;
            });
        }
    });
    // Reapply translations now that CMS data is loaded
    setLang(getCurrentLang());
  } catch (e) {
    console.warn("Failed to load CMS content:", e);
  }
}
loadCMSContent();

// ---- Fetch true public stats ----
async function loadPublicStats() {
  try {
    const stats = await apiGet('/stats');
    const mapping = {
      beneficiaries: stats.beneficiaries || 0,
      activeProjects: stats.activeProjects || 0,
      yearsActive: stats.yearsActive || 0,
      volunteers: stats.volunteers || 0,
      partnerOrgs: stats.partnerOrgs || 0
    };
    document.querySelectorAll('[data-stat-key]').forEach((el) => {
      const value = mapping[el.dataset.statKey];
      if (value === undefined) return;
      el.dataset.target = String(value);
      el.textContent = Number(value).toLocaleString('fr-FR') + (el.dataset.suffix || '');
    });
  } catch (e) {
    console.warn('Failed to load public stats:', e);
  }
}
loadPublicStats();

// ---- Floating Contact Widget ----
const fab = document.createElement('a');
fab.href = '/pages/contact.html';
fab.className = 'floating-contact-btn';
fab.innerHTML = `<i class="ph ph-chat-circle-dots"></i>`;
Object.assign(fab.style, {
  position: 'fixed', bottom: '2rem', right: '2rem',
  background: 'var(--gradient-accent)',
  color: 'var(--white)',
  width: '60px', height: '60px', borderRadius: '50%',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontSize: '1.8rem', boxShadow: '0 8px 30px rgba(230,57,70,0.35)',
  zIndex: '1000', transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
});
fab.onmouseover = () => {
  fab.style.transform = 'scale(1.1) translateY(-3px)';
  fab.style.boxShadow = '0 12px 35px rgba(230,57,70,0.5)';
};
fab.onmouseout = () => {
  fab.style.transform = 'scale(1) translateY(0)';
  fab.style.boxShadow = '0 8px 30px rgba(230,57,70,0.35)';
};
document.body.appendChild(fab);

// ---- 3D Card Tilt Effect ----
function initTilt() {
  const cards = document.querySelectorAll('.card, .stat-card, .impact-card, .team-card, .report-card, .project-card, .mv-card');
  
  cards.forEach(card => {
    // Ensure parent has perspective for proper 3D rendering
    const parent = card.parentElement;
    if (parent && !parent.style.perspective) {
      parent.style.perspective = '1000px';
    }
    
    card.style.transformStyle = 'preserve-3d';
    // Backing up original transition
    const originalTransition = card.style.transition || 'all var(--transition-base)';

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const width = rect.width;
      const height = rect.height;
      
      // Compute tilt angle (max 10 degrees)
      const rotateX = ((y / height) - 0.5) * -10;
      const rotateY = ((x / width) - 0.5) * 10;
      
      card.style.transition = 'transform 0.1s ease';
      card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform 0.5s ease, box-shadow 0.5s ease';
      card.style.transform = 'rotateX(0deg) rotateY(0deg) translateY(0)';
      // Restore default transition after reset animation completes
      setTimeout(() => {
        card.style.transition = originalTransition;
      }, 500);
    });
  });
}

// Enable 3D Tilt for desktop/mouse users only
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (!isTouchDevice) {
  document.addEventListener('DOMContentLoaded', () => {
    // Run after a slight delay to ensure elements are fully styled
    setTimeout(initTilt, 100);
  });
}

// ---- Expose globals ----
window.showToast = showToast;
window.apiPost = apiPost;
window.apiGet = apiGet;
