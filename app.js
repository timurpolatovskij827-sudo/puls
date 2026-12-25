/* =========================================================
   ПУЛЬС — интерактивность: 3 звука, бургер-меню, модалка
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Звуковой движок (Web Audio API, без внешних файлов) ---------- */
  const SOUND_KEY = 'puls_sound_enabled';
  const soundToggle = document.getElementById('soundToggle');
  let soundEnabled = true;
  let audioCtx = null;

  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved !== null) soundEnabled = saved === 'true';
  } catch (_) { /* приватный режим — оставляем звук включённым */ }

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
    // 1. Клик — короткий сухой щелчок
    click(ctx) {
      tone(ctx, { type: 'triangle', from: 720, to: 340, duration: 0.055, volume: 0.13 });
      tone(ctx, { type: 'square', from: 1200, to: 900, duration: 0.025, volume: 0.03 });
    },
    // 2. Открытие окна — восходящий свист/свуш
    open(ctx) {
      tone(ctx, { type: 'sine', from: 260, to: 700, duration: 0.22, volume: 0.13 });
      tone(ctx, { type: 'triangle', from: 390, to: 1050, start: 0.05, duration: 0.2, volume: 0.06 });
    },
    // 3. Успех — восходящий аккорд-фанфара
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
    const label = soundToggle.querySelector('.sound-toggle__label');
    if (label) label.textContent = soundEnabled ? 'Звук вкл' : 'Звук выкл';
  }
  renderSoundToggle();

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem(SOUND_KEY, String(soundEnabled)); } catch (_) {}
    renderSoundToggle();
    if (soundEnabled) playSound('click'); // подтверждение включения
  });

  /* ---------- Бургер-меню ---------- */
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobileMenu');
  // На тач-устройствах не открываем клавиатуру сразу — иначе она перекрывает форму
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function closeMobileMenu() {
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
    mobileMenu.hidden = true;
  }

  burger.addEventListener('click', () => {
    const opening = mobileMenu.hidden;
    mobileMenu.hidden = !opening;
    burger.setAttribute('aria-expanded', String(opening));
    burger.setAttribute('aria-label', opening ? 'Закрыть меню' : 'Открыть меню');
  });

  mobileMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMobileMenu));
  // Скрываем бургер-меню, когда экран стал шире точки перелома (надёжнее, чем resize)
  const desktopQuery = window.matchMedia('(min-width: 901px)');
  (desktopQuery.addEventListener ? desktopQuery.addEventListener.bind(desktopQuery, 'change')
                                 : desktopQuery.addListener.bind(desktopQuery))(event => {
    if (event.matches) closeMobileMenu();
  });

  /* ---------- Модальное окно ---------- */
  const modal = document.getElementById('modal');
  const form = document.getElementById('signupForm');
  const formView = document.getElementById('modalFormView');
  const successView = document.getElementById('modalSuccess');
  const formError = document.getElementById('formError');
  const fieldName = document.getElementById('fieldName');
  const fieldPhone = document.getElementById('fieldPhone');
  const fieldDirection = document.getElementById('fieldDirection');
  let lastFocused = null;
  let scrollYBeforeLock = 0;

  /* ---------- Блокировка прокрутки страницы под окном ---------- */
  // На iOS overflow:hidden на body не работает, поэтому фиксируем body по позиции
  function lockScroll() {
    scrollYBeforeLock = window.scrollY || window.pageYOffset || 0;
    document.body.style.top = `-${scrollYBeforeLock}px`;
    document.body.classList.add('no-scroll', 'is-locked');
  }

  function unlockScroll() {
    document.body.classList.remove('no-scroll', 'is-locked');
    document.body.style.top = '';
    if (scrollYBeforeLock) window.scrollTo(0, scrollYBeforeLock);
    scrollYBeforeLock = 0;
  }

  function openModal(trigger) {
    closeMobileMenu();
    lastFocused = trigger || document.activeElement;
    form.reset();
    clearInvalid();
    formError.hidden = true;
    formView.hidden = false;
    successView.hidden = true;
    modal.hidden = false;
    lockScroll();
    playSound('open');
    // Автфокус только там, где есть клавиатура: на телефоне он лишний
    requestAnimationFrame(() => { if (finePointer) fieldName.focus(); });
  }

  function closeModal() {
    modal.hidden = true;
    unlockScroll();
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

  /* ---------- Клавиатура на мобильных ---------- */
  [fieldName, fieldPhone, fieldDirection].forEach(field => {
    field.addEventListener('focus', () => {
      if (finePointer) return;
      // Даём браузерам время поднять клавиатуру, затем подкручиваем поле в видимую зону
      setTimeout(() => {
        field.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 320);
    });
  });

  // Клики по обычным интерактивным элементам — звук «клик»
  document.addEventListener('click', (event) => {
    if (!soundEnabled) return;
    if (event.target.closest('[data-open-modal], [data-close-modal], #soundToggle, #burger')) return;
    if (event.target.closest('[data-sound="click"], .btn, .nav a, .mobile-menu__nav a, .brand')) {
      playSound('click');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!modal.hidden) { playSound('click'); closeModal(); }
      else if (!mobileMenu.hidden) { closeMobileMenu(); }
      return;
    }
    if (event.key === 'Tab' && !modal.hidden) {
      const focusables = Array.from(modal.querySelectorAll('button, input, select, a[href]'))
        .filter(el => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Валидация и отправка формы ---------- */
  function clearInvalid() {
    [fieldName, fieldPhone, fieldDirection].forEach(el => el.closest('.form__field').classList.remove('is-invalid'));
  }

  [fieldName, fieldPhone, fieldDirection].forEach(el => {
    el.addEventListener('input', () => {
      el.closest('.form__field').classList.remove('is-invalid');
      formError.hidden = true;
    });
    el.addEventListener('change', () => {
      el.closest('.form__field').classList.remove('is-invalid');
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
      invalid.forEach(el => el.closest('.form__field').classList.add('is-invalid'));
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

  /* ---------- Service worker: оффлайн-доступ ---------- */
  // Регистрируем только на http(s): через file:// браузеры SW не разрешают
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* оффлайн-режим просто не включится */ });
    });
  }
})();
