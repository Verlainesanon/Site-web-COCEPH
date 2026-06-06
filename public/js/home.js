// ============================================================
// home.js — Homepage interactions
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

  // ---- Mini Map Preview ----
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

    // Project markers
    const projects = [
      { lat: 19.757, lng: -72.200, name: 'École Communautaire', theme: 'Éducation', status: 'active' },
      { lat: 19.200, lng: -72.700, name: 'Eau Potable Artibonite', theme: 'Eau & Santé', status: 'completed' },
      { lat: 18.200, lng: -73.750, name: 'Clinique Mobile du Sud', theme: 'Santé', status: 'active' },
      { lat: 18.543, lng: -72.338, name: 'Formation Agricole', theme: 'Agriculture', status: 'active' },
      { lat: 18.400, lng: -73.400, name: 'Reconstruction Nippes', theme: 'Logement', status: 'completed' },
      { lat: 18.549, lng: -72.337, name: 'Centre Jeunesse', theme: 'Jeunesse', status: 'active' },
      { lat: 19.500, lng: -71.850, name: 'Alphabétisation Femmes', theme: 'Éducation', status: 'active' },
      { lat: 18.650, lng: -74.130, name: 'Micro-Finance Grand-Anse', theme: 'Économie', status: 'active' },
    ];

    projects.forEach(p => {
      const color = p.status === 'active' ? '#00B4D8' : '#2EC4B6';
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      L.marker([p.lat, p.lng], { icon })
        .addTo(map)
        .bindPopup(`<strong>${p.name}</strong><br><em>${p.theme}</em>`);
    });
  }

  // ---- Testimonials Carousel ----
  const track = document.getElementById('testimonials-track');
  const dotsContainer = document.getElementById('carousel-dots');

  if (track) {
    const cards = track.querySelectorAll('.testimonial-card');
    let current = 0;
    let autoPlay;
    let visibleCount = window.innerWidth >= 900 ? 3 : window.innerWidth >= 640 ? 2 : 1;

    // Create dots
    const numSlides = Math.ceil(cards.length / visibleCount);
    for (let i = 0; i < numSlides; i++) {
      const dot = document.createElement('button');
      dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('aria-label', `Slide ${i + 1}`);
      dot.addEventListener('click', () => goTo(i));
      dotsContainer?.appendChild(dot);
    }

    function goTo(idx) {
      current = (idx + numSlides) % numSlides;
      const offset = current * (100 / visibleCount) * visibleCount;
      track.style.transform = `translateX(-${current * 100 / numSlides}%)`;
      // track.style.transform = `translateX(-${offset}%)`;

      // Update dots
      dotsContainer?.querySelectorAll('.carousel-dot').forEach((d, i) => {
        d.classList.toggle('active', i === current);
      });
    }

    document.getElementById('next-testimonial')?.addEventListener('click', () => {
      goTo(current + 1);
      resetAutoPlay();
    });

    document.getElementById('prev-testimonial')?.addEventListener('click', () => {
      goTo(current - 1);
      resetAutoPlay();
    });

    function resetAutoPlay() {
      clearInterval(autoPlay);
      autoPlay = setInterval(() => goTo(current + 1), 5000);
    }

    autoPlay = setInterval(() => goTo(current + 1), 5000);
  }

  // ---- Quick Donate Amount Selector ----
  const amountBtns = document.querySelectorAll('.amount-btn');
  const selectedAmountEl = document.getElementById('selected-amount');

  amountBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      amountBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (selectedAmountEl) {
        selectedAmountEl.textContent = btn.dataset.amount + '€';
      }
    });
  });

  // ---- Hero Donate Button ----
  const heroDonatBtn = document.getElementById('hero-donate-btn');
  if (heroDonatBtn) {
    heroDonatBtn.addEventListener('click', (e) => {
      // Add pulse animation on click
      heroDonatBtn.style.animation = 'pulse 0.3s ease';
      setTimeout(() => heroDonatBtn.style.animation = '', 300);
    });
  }

  // ---- Parallax on hero ----
  const heroBg = document.getElementById('hero-bg');
  if (heroBg) {
    window.addEventListener('scroll', () => {
      const scrolled = window.scrollY;
      heroBg.style.transform = `translateY(${scrolled * 0.4}px)`;
    }, { passive: true });
  }

});
