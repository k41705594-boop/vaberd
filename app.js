/* ВАБерд: каталог, заявка, просмотр фото, карта. Без зависимостей. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BASE = new URL('.', document.currentScript.src);
  const lead = $('#zayavka'), sent = $('#tak-pridet'), form = $('[data-order-form]'), dock = $('.dock');
  let want = null;   // кухня, похожую на которую хочет человек
  let color = null;  // кухня, которую человек открыл на первом экране

  /* «Показать ещё»: на виду 8 кухонь */
  const more = $('[data-goods-more]');
  if (more) {
    const rest = $$('.good', more.previousElementSibling).slice(8);
    for (const li of rest) li.hidden = true;
    more.hidden = !rest.length;
    more.addEventListener('click', () => {
      for (const li of rest) li.hidden = false;
      more.hidden = true;
      $('a', rest[0]).focus({ preventScroll: true });
    });
  }

  document.addEventListener('fabric:change', (e) => {
    const d = e.detail;
    if (d.user) color = { id: d.id, name: d.name };
  });

  /* ---------- форма ---------- */
  const drawLead = () => {
    const box = $('[data-lead-want]'), kinds = $('[data-lead-kinds]');
    box.hidden = !want;
    kinds.hidden = kinds.disabled = !!want;
    if (want) {
      $('[data-want-img]').src = want.img;
      $('[data-want-name]').textContent = want.name;
      $('[data-want-price]').textContent = 'на фото около ' + want.price;
    }
    const c = $('[data-lead-color]');
    c.hidden = !color;
    if (color) {
      $('img', c).src = new URL(`img/chip-${color.id}.webp`, BASE).href;
      $('[data-color-text]').textContent = color.name;
    }
  };

  const normPhone = (raw) => {
    let d = raw.replace(/\D/g, '');
    if (raw.trim().startsWith('+') && d[0] !== '7') return null;
    if (d.length === 11 && (d[0] === '7' || d[0] === '8')) d = d.slice(1);
    return d.length === 10 && /^[3-9]/.test(d) && !/^(\d)\1{9}$/.test(d) ? '+7' + d : null;
  };
  const pretty = (p) => p.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 $1 $2-$3-$4');
  const phone = form.elements.phone, err = $('[data-phone-error]');
  let tried = false;
  const check = () => {
    const ok = normPhone(phone.value);
    const text = ok ? '' : phone.value.trim() ? 'Проверьте номер: нужно 10 цифр после +7. Например, 913 123-45-67' : 'Напишите телефон, чтобы мы могли связаться';
    if (err.textContent !== text) err.textContent = text;
    err.hidden = !text;
    phone.setAttribute('aria-invalid', text ? 'true' : 'false');
    return ok;
  };
  phone.addEventListener('input', () => { if (tried) check(); });
  phone.addEventListener('blur', () => { const p = normPhone(phone.value); if (p) phone.value = pretty(p); });

  /* Ближайшие 7 рабочих дней: воскресенье выходной */
  const day = form.elements.day, part = form.elements.part;
  const fmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
  const fillDays = () => {
    const now = new Date(), was = day.value, list = [];
    for (let n = 1; list.length < 7; n++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 12);
      if (d.getDay()) list.push(fmt.format(d));
    }
    day.replaceChildren(day.options[0], ...list.map((t) => new Option(t, t)));
    day.value = list.includes(was) ? was : '';
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    tried = true;
    const p = check();
    if (!p) { phone.focus(); return; }
    const kinds = $$('[name=kind]:checked', form).map((k) => k.value.toLowerCase());
    const name = form.elements.name.value.trim(), note = form.elements.comment.value.trim();
    const lines = [want ? `Хочу похожую: ${want.name}, на фото около ${want.price}` : kinds.length ? 'Нужно: ' + kinds.join(', ') : 'Мебель не указана'];
    if (color) lines.push('Понравилась кухня: ' + color.name);
    if (day.value || part.value) lines.push(`Замер: ${day.value || 'день любой'}, ${part.value || 'время любое'} (пожелание)`);
    if (name) lines.push(name);
    lines.push(`${pretty(p)}. ${form.elements.way.value}`);
    if (note) lines.push('Комментарий: ' + note);
    $('[data-message]').replaceChildren(...lines.map((t) => { const el = document.createElement('p'); el.textContent = t; return el; }));
    lead.close();
    sent.showModal();
  });

  let opener = null;
  const vv = window.visualViewport;
  /* Видимая часть экрана без экранной клавиатуры */
  const fit = () => {
    lead.style.setProperty('--lead-h', Math.round(vv.height) + 'px');
    lead.style.setProperty('--lead-b', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px');
  };
  for (const a of $$('[data-lead]')) {
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('click', (e) => {
      if (!lead.showModal) return;
      e.preventDefault();
      opener = a;
      if (a.hasAttribute('data-want')) {
        const g = a.closest('.good');
        want = { name: g.dataset.name, price: g.dataset.price, img: $('img', g).src };
      }
      const kind = { 'Кухни': 'Кухня', 'Шкафы': 'Шкаф', 'Гардеробные': 'Гардеробная', 'Прихожие': 'Прихожая' }[a.dataset.kind];
      if (kind) $(`[name=kind][value="${kind}"]`, form).checked = true;
      fillDays();
      drawLead();
      if (vv) { fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
      lead.showModal();
      $('.lead__body').scrollTop = 0;
    });
  }
  $('[data-want-clear]').addEventListener('click', () => { want = null; drawLead(); $('[name=kind]', form).focus(); });
  const back = () => {
    if (lead.open || sent.open || !opener || document.activeElement !== document.body) return;
    opener.focus({ preventScroll: true });
  };
  lead.addEventListener('close', () => {
    if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
    back();
  });
  sent.addEventListener('close', back);

  /* ---------- окна ---------- */
  for (const d of $$('dialog')) {
    let down = null; // выделение текста, законченное за краем окна, его не закрывает
    d.addEventListener('pointerdown', (e) => { down = e.target; });
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { d.close(); return; }
      if (e.target !== d || down !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  }
  const sheet = $('#napisat');
  for (const a of $$('[data-write]')) a.addEventListener('click', (e) => { if (sheet.showModal) { e.preventDefault(); sheet.showModal(); } });

  const zoom = $('#foto'), zi = $('[data-zoom-img]');
  for (const a of $$('[data-zoom]')) {
    a.addEventListener('click', (e) => {
      if (!zoom.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      zi.alt = a.dataset.alt;
      zi.src = a.href;
      zoom.showModal();
    });
  }

  /* Нижняя панель прячется, когда такая же кнопка уже на экране */
  const go = $('.hero__go, .sub__go');
  if (go && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    dock.classList.toggle('is-away', e.isIntersecting);
    dock.inert = e.isIntersecting;
  }).observe(go);
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (dock.inert || dock.contains(el) || el.closest('dialog') || !el.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      const over = (el.closest('label') || el).getBoundingClientRect().bottom + 12 - dock.getBoundingClientRect().top;
      if (dock.offsetHeight && over > 0) scrollBy({ top: over, behavior: 'instant' });
    });
  });

  for (const b of $$('[data-map-open]')) b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = 'https://yandex.ru/map-widget/v1/?mode=search&z=16&text=%D0%9D%D0%BE%D0%B2%D0%BE%D1%81%D0%B8%D0%B1%D0%B8%D1%80%D1%81%D0%BA%2C%20%D1%83%D0%BB%D0%B8%D1%86%D0%B0%20%D0%93%D0%BD%D0%B5%D1%81%D0%B8%D0%BD%D1%8B%D1%85%2C%2010%2F1';
    f.title = 'ВАБерд на карте';
    f.className = 'map__frame';
    b.parentElement.replaceChildren(f);
  });
})();
