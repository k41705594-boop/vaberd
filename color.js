/* ВАБерд: примерка цвета фасадов и акцент страницы. Без зависимостей. */
(() => {
  'use strict';

  const KEY = 'vb-color';
  const WIPE_MS = 900;
  const WIPE_EASE = 'cubic-bezier(0.77, 0, 0.175, 1)';

  /* Акценты продублированы здесь, чтобы страницы без кухни красились без разметки образцов */
  const ACCENTS = {
    'belyj': '#141414',
    'olivkovyj': '#4F5A38',
    'grafit': '#33363A',
    'sinij': '#2F4766',
    'izumrud': '#1A5C4E',
    'kashemir': '#6B5B48'
  };
  const known = (id) => Object.prototype.hasOwnProperty.call(ACCENTS, id);

  const read = () => {
    try { const v = localStorage.getItem(KEY); return v && known(v) ? v : null; } catch (e) { return null; }
  };
  const write = (id) => {
    try { localStorage.setItem(KEY, id); } catch (e) { /* выбор живёт до закрытия страницы */ }
  };
  const paint = (accent) => {
    if (/^#[0-9a-f]{6}$/i.test(accent || '')) document.documentElement.style.setProperty('--accent', accent);
  };

  const saved = read();
  if (saved) paint(ACCENTS[saved]);

  const stage = document.querySelector('[data-fabric-stage]');
  const picker = document.querySelector('[data-fabric-picker]');
  const base = stage && stage.querySelector('.stage__img[data-fabric]');
  if (!stage || !picker || !base) return;

  const out = picker.querySelector('[data-fabric-name]');
  const radios = [...picker.querySelectorAll('input[type="radio"][name="fabric"]')];
  const radio = (id) => radios.find((r) => r.value === id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const conn = navigator.connection || {};
  const lite = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  const baseId = base.dataset.fabric;
  const baseSrc = base.getAttribute('src');
  const baseSet = base.getAttribute('srcset');

  /* Картинка цвета: те же src/srcset, что у исходной, с другим именем */
  const cache = new Map();
  const load = (id) => {
    if (cache.has(id)) return cache.get(id);
    const p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      if (!lite && base.sizes) img.sizes = base.sizes;
      if (!lite && baseSet) img.srcset = baseSet.split(baseId).join(id);
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = baseSrc.split(baseId).join(id);
    }).then((img) => (img.decode ? img.decode().then(() => img, () => img) : img));
    p.catch(() => cache.delete(id));
    cache.set(id, p);
    return p;
  };

  let want = baseId;   // что должно быть на кухне
  let shown = baseId;  // что на нём уже показано: сюда возвращаемся, если картинка не пришла
  let ticket = 0;      // номер последнего запроса: устаревшие ответы отбрасываем

  const layer = (id, src) => {
    const el = new Image();
    el.className = 'stage__img is-in';
    el.alt = '';
    el.setAttribute('aria-hidden', 'true');
    el.dataset.fabric = id;
    if (src.sizes) el.sizes = src.sizes;
    if (src.srcset) el.srcset = src.srcset;
    el.src = src.currentSrc || src.src;
    return el;
  };

  /* Новый слой ложится поверх и проявляется; нижние остаются, поэтому пустой сцены не бывает */
  const settle = (top) => {
    for (const el of [...stage.querySelectorAll('.stage__img')]) {
      if (el !== top && el !== base) el.remove();
    }
  };

  const show = (id, how) => {
    const my = ++ticket;
    want = id;
    return load(id).then((img) => {
      if (my !== ticket) return;
      shown = id;
      const top = layer(id, img);
      stage.append(top);
      if (how === 'wipe' && !reduced.matches && top.animate) {
        top.classList.remove('is-in');
        const a = top.animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          { duration: WIPE_MS, easing: WIPE_EASE }
        );
        a.finished.then(() => { if (top.isConnected && stage.lastElementChild === top) settle(top); }, () => {});
        return;
      }
      if (how === 'none') { top.classList.remove('is-in'); settle(top); return; }
      top.getBoundingClientRect(); // стартовое состояние для перехода
      top.classList.remove('is-in');
      const done = () => { if (stage.lastElementChild === top) settle(top); };
      top.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 400);
    }, () => {
      /* Картинка не пришла: возвращаем образец, подпись и заказ к цвета, которая видна */
      if (my !== ticket) return;
      want = shown;
      const r = radio(shown);
      if (!r) return;
      r.checked = true;
      if (how !== 'wipe' && read() === id) write(shown);
      announce(r, how === 'fade' && touched);
    });
  };

  const announce = (r, user) => {
    if (out) out.textContent = r.dataset.name || '';
    paint(r.dataset.accent || ACCENTS[r.value]);
    document.dispatchEvent(new CustomEvent('fabric:change', {
      detail: { id: r.value, name: r.dataset.name || '', user }
    }));
  };

  /* Выбор человека: мышь, палец или стрелки. Программная смена checked события change не даёт */
  let touched = false;
  picker.addEventListener('change', (e) => {
    const r = e.target;
    if (!r || r.name !== 'fabric') return;
    touched = true;
    write(r.value);
    announce(r, true);
    show(r.value, 'fade');
  });

  const preloadRest = () => {
    const rest = radios.map((r) => r.value).filter((id) => id !== baseId);
    const run = () => rest.reduce((p, id) => p.then(() => load(id)).catch(() => {}), Promise.resolve());
    if (lite) return;
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2500 }); else setTimeout(run, 600);
  };

  const baseReady = () => new Promise((resolve) => {
    if (base.complete) resolve(); else {
      base.addEventListener('load', resolve, { once: true });
      base.addEventListener('error', resolve, { once: true });
    }
  });

  const inView = () => {
    const r = stage.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && document.visibilityState === 'visible';
  };

  const start = () => {
    /* Образец нажали раньше, чем загрузился скрипт: это выбор человека, не теряем его */
    const early = radios.find((r) => r.checked && !r.defaultChecked);
    if (early) {
      touched = true;
      write(early.value);
      announce(early, true);
      show(early.value, 'fade');
      return baseReady().then(preloadRest);
    }
    const back = saved && radio(saved);
    if (back) {
      /* Сохранённый выбор возвращаем сразу, без протяжки */
      back.checked = true;
      announce(back, false);
      if (back.value !== baseId) show(back.value, 'none');
      return baseReady().then(preloadRest);
    }
    const first = radios.find((r) => r.hasAttribute('data-default'));
    if (!first || first.value === baseId || lite) return baseReady().then(preloadRest);
    /* Сначала исходная кухня (он же LCP), потом один раз протягиваем стартовую цвет */
    return baseReady()
      .then(() => load(first.value))
      .then(() => {
        if (touched) return;
        first.checked = true;
        announce(first, false);
        return show(first.value, inView() ? 'wipe' : 'none');
      }, () => {})
      .then(preloadRest);
  };

  start();

  /* Другая вкладка сменила цвет: подхватываем без записи и без «выбора человеком» */
  addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue || !known(e.newValue) || e.newValue === want) return;
    const r = radio(e.newValue);
    if (!r) return;
    r.checked = true;
    announce(r, false);
    show(r.value, 'fade');
  });
})();
