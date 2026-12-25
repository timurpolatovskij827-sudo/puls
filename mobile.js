/* =========================================================
   ПУЛЬС — мобильная версия: звук, меню, bottom-sheet, форма
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Звуковой движок (Web Audio API) ---------- */
  const SOUND_KEY = 'puls_sound_enabled';
  const soundToggle = document.getElementById('soundToggle');
  let soundEnabled = true;
  let audioCtx = null;

  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved !== null) soundEnabled = saved === 'true';
  } catch (_) { /* приватный режим */ }

  function getContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function tone(ctx, { type = 'sine', from, to = from, start = 0, duration = 0.1, volume = 0.12 }) {
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  const sounds = {
    // клик — короткий сухой щелчок
    click(ctx) {
      tone(ctx, { type: 'triangle', from: 720, to: 340, duration: 0.055, volume: 0.13 });
      tone(ctx, { type: 'square', from: 1200, to: 900, duration: 0.025, volume: 0.03 });
    },
    // открытие окна — восходящий свуш
    open(ctx) {
      tone(ctx, { type: 'sine', from: 260, to: 700, duration: 0.22, volume: 0.13 });
      tone(ctx, { type: 'triangle', from: 390, to: 1050, start: 0.05, duration: 0.2, volume: 0.06 });
    },
    // успех — восходящая фанфара
    success(ctx) {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        tone(ctx, { type: 'sine', from: freq, start: i * 0.085, duration: 0.28, volume: 0.12 });
        tone(ctx, { type: 'triangle', from: freq * 2, start: i * 0.085, duration: 0.16, volume: 0.035 });
      });
    }
  };

  function playSound(name) {
    if (!soundEnabled) return;
    const ctx = getContext();
    if (ctx && sounds[name]) sounds[name](ctx);
  }

  function renderSoundToggle() {
    soundToggle.classList.toggle('is-off', !soundEnabled);
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled ? 'Выключить звук' : 'Включить звук');
  }
  renderSoundToggle();

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem(SOUND_KEY, String(soundEnabled)); } catch (_) {}
    renderSoundToggle();
    if (soundEnabled) playSound('click');
  });
  /* ---------- Блокировка прокрутки (меню и модалка) ---------- */
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobileMenu');
  const modal = document.getElementById('modal');
  let scrollYBeforeLock = 0;
  let scrollLocked = false;

  // position:fixed + сохранение позиции надёжно работают и в iOS Safari,
  // где одного overflow:hidden на body недостаточно.
  function syncScrollLock() {
    const shouldLock = !mobileMenu.hidden || !modal.hidden;
    if (shouldLock && !scrollLocked) {
      scrollYBeforeLock = window.scrollY || window.pageYOffset || 0;
      document.body.style.top = `-${scrollYBeforeLock}px`;
      document.body.classList.add('no-scroll', 'is-locked');
      scrollLocked = true;
    } else if (!shouldLock && scrollLocked) {
      document.body.classList.remove('no-scroll', 'is-locked');
      document.body.style.top = '';
      scrollLocked = false;
      if (scrollYBeforeLock) {
        const html = document.documentElement;
        const prev = html.style.scrollBehavior;
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, scrollYBeforeLock);
        html.style.scrollBehavior = prev;
      }
      scrollYBeforeLock = 0;
    }
  }

  /* ---------- Бургер-меню ---------- */
  function closeMobileMenu() {
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
    mobileMenu.hidden = true;
    syncScrollLock();
  }

  function openMobileMenu() {
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Закрыть меню');
    mobileMenu.hidden = false;
    syncScrollLock();
  }

  burger.addEventListener('click', () => {
    playSound('click');
    if (mobileMenu.hidden) openMobileMenu();
    else closeMobileMenu();
  });

  // При повороте экрана / изменении ширины выше мобильного порога меню
  // скрывается CSS, поэтому снимаем блокировку прокрутки вручную.
  const closeMenuOnWide = () => {
    if (window.innerWidth >= 700 && !mobileMenu.hidden) closeMobileMenu();
  };
  window.addEventListener('resize', closeMenuOnWide);
  window.addEventListener('orientationchange', closeMenuOnWide);

  mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      playSound('click');
      closeMobileMenu();
    });
  });

  /* ---------- Модальное окно (bottom sheet) ---------- */
  const form = document.getElementById('signupForm');
  const formView = document.getElementById('modalFormView');
  const successView = document.getElementById('modalSuccess');
  const formError = document.getElementById('formError');
  const fieldName = document.getElementById('fieldName');
  const fieldPhone = document.getElementById('fieldPhone');
  const fieldDirection = document.getElementById('fieldDirection');
  let lastFocused = null;

  function openModal(trigger) {
    closeMobileMenu();
    lastFocused = trigger || document.activeElement;
    form.reset();
    clearInvalid();
    formError.hidden = true;
    formView.hidden = false;
    successView.hidden = true;
    modal.hidden = false;
    syncScrollLock();
    playSound('open');
  }

  function closeModal() {
    modal.hidden = true;
    syncScrollLock();
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  document.querySelectorAll('[data-open-modal]').forEach(btn => {
    btn.addEventListener('click', () => openModal(btn));
  });

  document.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', () => {
      playSound('click');
      closeModal();
    });
  });
  /* ---------- Валидация и отправка формы ---------- */
  function clearInvalid() {
    [fieldName, fieldPhone, fieldDirection].forEach(el => el.closest('.m-field').classList.remove('is-invalid'));
  }

  [fieldName, fieldPhone, fieldDirection].forEach(el => {
    el.addEventListener('input', () => {
      el.closest('.m-field').classList.remove('is-invalid');
      formError.hidden = true;
    });
    el.addEventListener('change', () => {
      el.closest('.m-field').classList.remove('is-invalid');
      formError.hidden = true;
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearInvalid();
    const invalid = [];
    if (fieldName.value.trim().length < 2) invalid.push(fieldName);
    if (fieldPhone.value.replace(/\D/g, '').length < 10) invalid.push(fieldPhone);
    if (!fieldDirection.value) invalid.push(fieldDirection);

    if (invalid.length) {
      invalid.forEach(el => el.closest('.m-field').classList.add('is-invalid'));
      formError.textContent = 'Проверь имя, телефон и выбор направления';
      formError.hidden = false;
      invalid[0].focus();
      playSound('click');
      return;
    }

    // Заявка передаётся куратору; бэкенд не подключаем.
    playSound('success');
    formView.hidden = true;
    successView.hidden = false;
    const doneBtn = successView.querySelector('[data-close-modal]');
    if (doneBtn) doneBtn.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!modal.hidden) { playSound('click'); closeModal(); }
      else if (!mobileMenu.hidden) closeMobileMenu();
    }
  });

  /* ---------- Точки-индикаторы свайп-ленты отзывов ---------- */
  const rail = document.getElementById('reviewsRail');
  const dots = document.getElementById('reviewDots');
  const reviewCards = rail ? Array.from(rail.querySelectorAll('.m-review')) : [];

  if (rail && dots && reviewCards.length) {
    reviewCards.forEach((card, i) => {
      const dot = document.createElement('i');
      if (i === 0) dot.classList.add('is-active');
      dots.appendChild(dot);
    });

    const updateDots = () => {
      const railRect = rail.getBoundingClientRect();
      const center = railRect.left + rail.clientWidth / 2;
      let active = 0;
      let best = Infinity;
      reviewCards.forEach((card, i) => {
        const r = card.getBoundingClientRect();
        const dist = Math.abs(r.left + r.width / 2 - center);
        if (dist < best) { best = dist; active = i; }
      });
      Array.from(dots.children).forEach((dot, i) => dot.classList.toggle('is-active', i === active));
    };
    rail.addEventListener('scroll', updateDots, { passive: true });
    window.addEventListener('resize', updateDots);
  }

  /* ---------- Плавающая кнопка «Записаться» ---------- */
  // Показываем кнопку, когда главный экран ушёл вверх за пределы видимой области
  const ctaBar = document.getElementById('ctaBar');
  const hero = document.getElementById('hero');

  if (ctaBar && hero) {
    const updateCtaBar = () => {
      ctaBar.classList.toggle('is-visible', hero.getBoundingClientRect().bottom < 0);
    };
    window.addEventListener('scroll', updateCtaBar, { passive: true });
    window.addEventListener('resize', updateCtaBar);
    updateCtaBar();
  }
})();