// ============================================================
// home.js - Homepage interactions
// ============================================================

// Initialisation de la carte des projets (chargee a la demande, voir lazy.js).
function initialiserCarte() {
  if (document.getElementById('preview-map') && window.L) {
    const map = L.map('preview-map', {
      center: [18.9712, -72.3288],
      zoom: 7,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    apiGet('/projects?limit=8').then((res) => {
      const projects = res.projects || [];
      projects.forEach((p) => {
        if (!p.lat || !p.lng) return;
        const color = p.status === 'active' ? '#00B4D8' : '#2EC4B6';
        const icon = L.divIcon({
          className: '',
          html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        L.marker([p.lat, p.lng], { icon })
          .addTo(map)
          .bindPopup(`<strong>${p.title}</strong><br><em>${p.theme || 'Projet COCPEH'}</em>`);
      });
    }).catch((err) => console.warn('Projects map not loaded', err));
  }
}
window.initialiserCarte = initialiserCarte;

document.addEventListener('DOMContentLoaded', () => {
  const track = document.getElementById('testimonials-track');
  const dotsContainer = document.getElementById('carousel-dots');

  if (track) {
    const cards = track.querySelectorAll('.testimonial-card');
    let current = 0;
    let autoPlay;
    const visibleCount = window.innerWidth >= 900 ? 3 : window.innerWidth >= 640 ? 2 : 1;
    const numSlides = Math.ceil(cards.length / visibleCount);

    for (let i = 0; i < numSlides; i += 1) {
      const dot = document.createElement('button');
      dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('aria-label', `Slide ${i + 1}`);
      dot.addEventListener('click', () => goTo(i));
      dotsContainer?.appendChild(dot);
    }

    function goTo(idx) {
      current = (idx + numSlides) % numSlides;
      track.style.transform = `translateX(-${current * 100 / numSlides}%)`;
      dotsContainer?.querySelectorAll('.carousel-dot').forEach((d, i) => {
        d.classList.toggle('active', i === current);
      });
    }

    function resetAutoPlay() {
      clearInterval(autoPlay);
      autoPlay = setInterval(() => goTo(current + 1), 5000);
    }

    document.getElementById('next-testimonial')?.addEventListener('click', () => {
      goTo(current + 1);
      resetAutoPlay();
    });

    document.getElementById('prev-testimonial')?.addEventListener('click', () => {
      goTo(current - 1);
      resetAutoPlay();
    });

    autoPlay = setInterval(() => goTo(current + 1), 5000);
  }

  const amountBtns = document.querySelectorAll('.amount-btn');
  const selectedAmountEl = document.getElementById('selected-amount');

  amountBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      amountBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (selectedAmountEl) selectedAmountEl.textContent = `${btn.dataset.amount}€`;
    });
  });

  const heroDonatBtn = document.getElementById('hero-donate-btn');
  if (heroDonatBtn) {
    heroDonatBtn.addEventListener('click', () => {
      heroDonatBtn.style.animation = 'pulse 0.3s ease';
      setTimeout(() => { heroDonatBtn.style.animation = ''; }, 300);
    });
  }

  const heroBg = document.getElementById('hero-bg');
  if (heroBg) {
    window.addEventListener('scroll', () => {
      heroBg.style.transform = `translateY(${window.scrollY * 0.4}px)`;
    }, { passive: true });
  }
});
