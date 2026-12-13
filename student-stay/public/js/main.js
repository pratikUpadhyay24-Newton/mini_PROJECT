(function () {
  'use strict';

  // Sticky navbar shadow on scroll
  const siteHeader = document.querySelector('[data-site-header]');
  if (siteHeader) {
    const syncHeaderShadow = () => {
      siteHeader.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', syncHeaderShadow, { passive: true });
    syncHeaderShadow();
  }

  // Mobile navigation toggle
  const navToggle = document.querySelector('[data-nav-toggle]');
  const navMenu = document.querySelector('[data-nav-menu]');
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  // Section fade-up on scroll (respecting prefers-reduced-motion)
  const revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length > 0) {
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof window.IntersectionObserver === 'undefined') {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    } else {
      const observer = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
      );
      revealEls.forEach((el) => observer.observe(el));
    }
  }

  // Confirmation prompt for delete and moderation actions
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const message = form.getAttribute('data-confirm');
    if (message && !window.confirm(message)) {
      event.preventDefault();
    }
  });

  // Registration role conditional fields
  const roleSelect = document.querySelector('[data-role-select]');
  if (roleSelect) {
    const vendorGroup = document.querySelector('[data-vendor-fields]');
    const studentGroup = document.querySelector('[data-student-fields]');
    const businessInput = vendorGroup ? vendorGroup.querySelector('input') : null;

    const syncRoleFields = () => {
      const role = roleSelect.value;
      if (vendorGroup) {
        vendorGroup.style.display = role === 'vendor' ? 'flex' : 'none';
      }
      if (businessInput) {
        businessInput.required = role === 'vendor';
      }
      if (studentGroup) {
        studentGroup.style.display = role === 'student' ? 'flex' : 'none';
      }
    };

    roleSelect.addEventListener('change', syncRoleFields);
    syncRoleFields();
  }

  // Photo gallery switcher on room detail page
  const gallery = document.querySelector('[data-gallery]');
  if (gallery) {
    const mainImg = gallery.querySelector('[data-gallery-main]');
    const thumbs = gallery.querySelectorAll('[data-gallery-thumb]');
    thumbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-src');
        if (mainImg && src) {
          mainImg.src = src;
        }
        thumbs.forEach((item) => item.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });
  }

  // Image preview before upload
  const photoInput = document.querySelector('[data-photo-input]');
  const previewContainer = document.querySelector('[data-photo-preview]');
  if (photoInput && previewContainer) {
    photoInput.addEventListener('change', () => {
      previewContainer.innerHTML = '';
      const files = Array.from(photoInput.files || []);
      if (files.length === 0) return;

      if (files.length > 8) {
        const warn = document.createElement('p');
        warn.className = 'form-hint';
        warn.style.color = '#991B1B';
        warn.textContent = 'You selected more than 8 files. Only up to 8 photos can be uploaded.';
        previewContainer.appendChild(warn);
      }

      files.slice(0, 8).forEach((file) => {
        const card = document.createElement('div');
        card.className = 'preview-item';

        const img = document.createElement('img');
        img.alt = file.name;
        const objectUrl = URL.createObjectURL(file);
        img.src = objectUrl;
        img.onload = () => URL.revokeObjectURL(objectUrl);

        const label = document.createElement('div');
        label.className = 'preview-item-label';
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        label.textContent = `${file.name} (${sizeMB} MB)`;
        if (file.size > 2 * 1024 * 1024) {
          label.style.color = '#991B1B';
        }

        card.appendChild(img);
        card.appendChild(label);
        previewContainer.appendChild(card);
      });
    });
  }

  // Read-only Leaflet map on room detail page
  const roomMapEl = document.querySelector('[data-room-map]');
  if (roomMapEl && typeof window.L !== 'undefined') {
    const lat = parseFloat(roomMapEl.getAttribute('data-lat'));
    const lng = parseFloat(roomMapEl.getAttribute('data-lng'));
    const label = roomMapEl.getAttribute('data-title') || 'Room location';

    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      const map = window.L.map(roomMapEl).setView([lat, lng], 15);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      window.L.marker([lat, lng]).addTo(map).bindPopup(label).openPopup();
    }
  }

  // Interactive Leaflet pin picker on vendor room form & admin college form
  const pickerEl = document.querySelector('[data-map-picker]');
  if (pickerEl && typeof window.L !== 'undefined') {
    const latInput = document.querySelector('[data-lat-input]');
    const lngInput = document.querySelector('[data-lng-input]');
    const initialLat = latInput && latInput.value ? parseFloat(latInput.value) : 18.5204;
    const initialLng = lngInput && lngInput.value ? parseFloat(lngInput.value) : 73.8567;

    const map = window.L.map(pickerEl).setView([initialLat, initialLng], 13);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const marker = window.L.marker([initialLat, initialLng], { draggable: true }).addTo(map);

    const updateInputs = (lat, lng) => {
      if (latInput) latInput.value = lat.toFixed(6);
      if (lngInput) lngInput.value = lng.toFixed(6);
    };

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      updateInputs(e.latlng.lat, e.latlng.lng);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      updateInputs(pos.lat, pos.lng);
    });

    const syncFromInputs = () => {
      const lat = parseFloat(latInput.value);
      const lng = parseFloat(lngInput.value);
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        marker.setLatLng([lat, lng]);
        map.panTo([lat, lng]);
      }
    };

    if (latInput) latInput.addEventListener('change', syncFromInputs);
    if (lngInput) lngInput.addEventListener('change', syncFromInputs);
  }
})();
