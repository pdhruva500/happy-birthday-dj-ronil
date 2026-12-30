import { REALMS, MEMORIES } from '../data/memories.js';

export function createHudController(callbacks) {
  const els = {
    introOverlay: document.getElementById('intro-overlay'),
    loadPct: document.getElementById('load-pct'),
    btnLaunch: document.getElementById('btn-launch'),
    btnLaunchLabel: document.getElementById('btn-launch-label'),
    btnLaunchSilent: document.getElementById('btn-launch-silent'),
    hud: document.getElementById('hud'),

    chapterNum: document.getElementById('hud-chapter-num'),
    chapterYear: document.getElementById('hud-chapter-year'),
    chapterName: document.getElementById('hud-chapter-name'),
    chapterSub: document.getElementById('hud-chapter-sub'),

    btnModeCruise: document.getElementById('btn-mode-cruise'),
    btnModeExplore: document.getElementById('btn-mode-explore'),
    exploreHint: document.getElementById('explore-hint'),

    btnGallery: document.getElementById('btn-gallery'),
    btnLetter: document.getElementById('btn-letter'),
    btnMute: document.getElementById('btn-mute'),

    btnDjPrev: document.getElementById('btn-dj-prev'),
    btnDjNext: document.getElementById('btn-dj-next'),
    djTrackName: document.getElementById('dj-track-name'),
    djEqBars: Array.from(document.querySelectorAll('#dj-eq span')),

    btnPlayPause: document.getElementById('btn-play-pause'),
    chapterStops: document.getElementById('chapter-stops'),
    scrubber: document.getElementById('timeline-scrubber'),
    scrubberFill: document.getElementById('scrubber-fill'),

    btnBlowCandles: document.getElementById('btn-blow-candles'),
    candleBtnLabel: document.getElementById('candle-btn-label'),
    btnFirework: document.getElementById('btn-firework'),
    odoStars: document.getElementById('odo-stars'),
    odoFireworks: document.getElementById('odo-fireworks'),

    stampToast: document.getElementById('stamp-toast'),
    stampKicker: document.getElementById('stamp-kicker'),
    stampTitle: document.getElementById('stamp-title'),
    stampBody: document.getElementById('stamp-body'),

    hoverTag: document.getElementById('hover-tag'),
    hoverKicker: document.getElementById('hover-kicker'),
    hoverTitle: document.getElementById('hover-title'),

    lightbox: document.getElementById('lightbox'),
    lbImg: document.getElementById('lb-img'),
    lbDate: document.getElementById('lb-date'),
    lbLocation: document.getElementById('lb-location'),
    lbIndex: document.getElementById('lb-index'),
    lbTitle: document.getElementById('lb-title'),
    lbCaption: document.getElementById('lb-caption'),
    lbPeople: document.getElementById('lb-people'),
    lbPrev: document.getElementById('lb-prev'),
    lbNext: document.getElementById('lb-next'),
    lbFly: document.getElementById('lb-fly'),

    galleryModal: document.getElementById('gallery-modal'),
    galleryFilters: document.getElementById('gallery-filters'),
    galleryGrid: document.getElementById('gallery-grid'),

    letterModal: document.getElementById('letter-modal'),
    btnLetterFinale: document.getElementById('btn-letter-finale'),
  };

  let currentLightboxIdx = 0;
  let toastTimer = null;
  let activeRealmShown = -1;

  // Build chapter jump buttons in bottom timeline
  const stopBtns = REALMS.map((r, idx) => {
    const btn = document.createElement('button');
    btn.className = 'chapter-stop-btn' + (idx === 0 ? ' active' : '');
    btn.textContent = r.short;
    btn.title = `${r.year} — ${r.name}`;
    btn.addEventListener('click', () => callbacks.onJumpRealm(idx));
    els.chapterStops.appendChild(btn);
    return btn;
  });

  // Populate Gallery Archive Grid
  function renderGallery(filter = 'all') {
    els.galleryGrid.innerHTML = '';
    const filtered = MEMORIES.map((m, idx) => ({ m, idx })).filter(({ m }) => {
      if (filter === 'all') return true;
      return m.category === filter;
    });

    for (const { m, idx } of filtered) {
      const card = document.createElement('button');
      card.className = 'gal-item';
      card.innerHTML = `
        <img class="gal-thumb" src="./photos/${m.file}" alt="${m.title}" loading="lazy" />
        <div class="gal-meta">
          <div class="gal-year">${m.date}</div>
          <div class="gal-title">${m.title}</div>
          <div class="gal-people">${m.people.join(' · ')}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        closeModals();
        openLightbox(idx);
      });
      els.galleryGrid.appendChild(card);
    }
  }
  renderGallery('all');

  els.galleryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-chip');
    if (!btn) return;
    els.galleryFilters.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    renderGallery(btn.dataset.filter);
  });

  // Modal helpers
  function closeModals() {
    els.lightbox.classList.add('hidden');
    els.galleryModal.classList.add('hidden');
    els.letterModal.classList.add('hidden');
  }

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeModals);
  });

  function openLightbox(index) {
    currentLightboxIdx = (index + MEMORIES.length) % MEMORIES.length;
    const m = MEMORIES[currentLightboxIdx];
    els.lbImg.src = `./photos/${m.file}`;
    els.lbImg.alt = m.title;
    els.lbDate.textContent = m.date;
    els.lbLocation.textContent = m.location;
    els.lbIndex.textContent = `${String(currentLightboxIdx + 1).padStart(2, '0')} / ${MEMORIES.length}`;
    els.lbTitle.textContent = m.title;
    els.lbCaption.textContent = m.caption;
    els.lbPeople.innerHTML = m.people.map((p) => `<span class="person-chip">${p}</span>`).join('');
    els.lightbox.classList.remove('hidden');
    if (callbacks.onOpenLightbox) callbacks.onOpenLightbox();
  }

  els.lbPrev.addEventListener('click', () => openLightbox(currentLightboxIdx - 1));
  els.lbNext.addEventListener('click', () => openLightbox(currentLightboxIdx + 1));
  els.lbFly.addEventListener('click', () => {
    const mem = MEMORIES[currentLightboxIdx];
    closeModals();
    callbacks.onFlyToMemory(mem);
  });

  function openGallery() {
    closeModals();
    els.galleryModal.classList.remove('hidden');
  }

  function openLetter() {
    closeModals();
    els.letterModal.classList.remove('hidden');
  }

  // Launch Buttons
  els.btnLaunch.addEventListener('click', () => {
    els.introOverlay.classList.add('hidden');
    els.hud.classList.remove('hud-hidden');
    callbacks.onLaunch(true);
  });

  els.btnLaunchSilent.addEventListener('click', () => {
    els.introOverlay.classList.add('hidden');
    els.hud.classList.remove('hud-hidden');
    callbacks.onLaunch(false);
  });

  // Top Controls
  els.btnModeCruise.addEventListener('click', () => {
    setModeUI('cruise');
    callbacks.onSetMode('cruise');
  });

  els.btnModeExplore.addEventListener('click', () => {
    setModeUI('explore');
    callbacks.onSetMode('explore');
  });

  els.btnGallery.addEventListener('click', openGallery);
  els.btnLetter.addEventListener('click', openLetter);
  els.btnMute.addEventListener('click', () => {
    const unmuted = callbacks.onToggleMute();
    updateMuteUI(unmuted);
  });

  els.btnDjPrev.addEventListener('click', () => callbacks.onDjPrev());
  els.btnDjNext.addEventListener('click', () => callbacks.onDjNext());

  // Bottom Timeline & Toy Controls
  els.btnPlayPause.addEventListener('click', () => callbacks.onTogglePlay());
  els.scrubber.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 1000;
    els.scrubberFill.style.width = `${val * 100}%`;
    callbacks.onScrub(val);
  });

  els.btnBlowCandles.addEventListener('click', () => callbacks.onToggleCandles());
  els.btnFirework.addEventListener('click', () => callbacks.onLaunchFireworkSalvo());
  els.btnLetterFinale.addEventListener('click', () => {
    closeModals();
    callbacks.onGrandFinale();
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (!els.introOverlay.classList.contains('hidden')) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.key === 'Escape') {
      closeModals();
      return;
    }

    if (!els.lightbox.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft') openLightbox(currentLightboxIdx - 1);
      if (e.key === 'ArrowRight') openLightbox(currentLightboxIdx + 1);
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      callbacks.onLaunchFireworkSalvo();
    } else if (e.key === 'b' || e.key === 'B') {
      callbacks.onToggleCandles();
    } else if (e.key === 'g' || e.key === 'G') {
      openGallery();
    } else if (e.key === 'l' || e.key === 'L') {
      openLetter();
    } else if (e.key === '[') {
      callbacks.onDjPrev();
    } else if (e.key === ']') {
      callbacks.onDjNext();
    } else if (e.key === 'p' || e.key === 'P') {
      callbacks.onTogglePlay();
    } else if (e.key === 'm' || e.key === 'M') {
      const unmuted = callbacks.onToggleMute();
      updateMuteUI(unmuted);
    }
  });

  // Public UI Update Methods
  function setLoadProgress(ratio) {
    const pct = Math.round(ratio * 100);
    els.loadPct.textContent = `${pct}%`;
    if (pct >= 100) {
      els.btnLaunch.disabled = false;
      els.btnLaunchSilent.disabled = false;
      els.btnLaunchLabel.textContent = 'ENTER THE 3D WORLD';
    }
  }

  function setModeUI(mode) {
    els.btnModeCruise.classList.toggle('active', mode === 'cruise');
    els.btnModeExplore.classList.toggle('active', mode === 'explore');
    els.exploreHint.classList.toggle('hidden', mode !== 'explore');
  }

  function updatePlayUI(playing) {
    els.btnPlayPause.textContent = playing ? '⏸' : '▶';
  }

  function updateMuteUI(unmuted) {
    els.btnMute.textContent = unmuted ? '🔊' : '🔇';
  }

  function updateCandleUI(lit) {
    els.candleBtnLabel.textContent = lit ? 'Blow Out Candles' : 'Relight Candles';
  }

  function updateStats(starsCollected, fireworksCount) {
    els.odoStars.textContent = `${starsCollected}/7`;
    els.odoFireworks.textContent = String(fireworksCount).padStart(3, '0');
  }

  function updateTimeline(t, realmIdx) {
    const pct = Math.max(0, Math.min(1, t));
    if (document.activeElement !== els.scrubber) {
      els.scrubber.value = Math.round(pct * 1000);
    }
    els.scrubberFill.style.width = `${pct * 100}%`;

    if (realmIdx !== activeRealmShown) {
      activeRealmShown = realmIdx;
      const r = REALMS[realmIdx];
      if (r) {
        els.chapterNum.textContent = r.num;
        els.chapterYear.textContent = r.year;
        els.chapterName.textContent = r.name;
        els.chapterSub.textContent = r.subtitle;
        stopBtns.forEach((b, i) => b.classList.toggle('active', i === realmIdx));
      }
    }
  }

  function showStamp(kicker, title, body, duration = 4200) {
    els.stampKicker.textContent = kicker;
    els.stampTitle.textContent = title;
    els.stampBody.textContent = body;
    els.stampToast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.stampToast.classList.remove('show');
    }, duration);
  }

  function setHoverTag(meta, clientX, clientY) {
    if (!meta) {
      els.hoverTag.classList.remove('visible');
      return;
    }
    els.hoverKicker.textContent = meta.kicker;
    els.hoverTitle.textContent = meta.title;
    els.hoverTag.style.left = `${clientX}px`;
    els.hoverTag.style.top = `${clientY}px`;
    els.hoverTag.classList.add('visible');
  }

  function isModalOpen() {
    return (
      !els.lightbox.classList.contains('hidden') ||
      !els.galleryModal.classList.contains('hidden') ||
      !els.letterModal.classList.contains('hidden')
    );
  }

  function updateDjTrack(track) {
    if (track) els.djTrackName.textContent = track.title;
  }

  function updateDjEq(bands) {
    if (!bands || !els.djEqBars.length) return;
    for (let i = 0; i < els.djEqBars.length; i++) {
      const h = Math.max(2, Math.round((bands[i] || 0) * 13));
      els.djEqBars[i].style.height = `${h}px`;
    }
  }

  return {
    setLoadProgress,
    setModeUI,
    updatePlayUI,
    updateMuteUI,
    updateCandleUI,
    updateStats,
    updateTimeline,
    updateDjTrack,
    updateDjEq,
    showStamp,
    setHoverTag,
    openLightbox,
    openLetter,
    isModalOpen,
  };
}
