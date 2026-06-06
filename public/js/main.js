// ============================================================
// main.js — Core interactions for COCPEH site
// ============================================================

const API_BASE = '/api';
const LANG_KEY = 'cocpeh_lang';

// ---- Navbar Scroll Effect ----
const navbar = document.getElementById('navbar');
if (navbar) {
  const handleScroll = () => {
    if (window.scrollY > 60) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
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
  return response.json();
}

async function apiGet(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`);
  return response.json();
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
// Translations are now loaded globally via window.TRANSLATIONS from i18n.js
const TRANSLATIONS = window.TRANSLATIONS || {};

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
}

// Init language
window.setLang = setLang;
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
