(() => {
  'use strict';

  /* ==========================================
     Бургер-меню
     ========================================== */

  const burger = document.querySelector('.burger');
  const nav = document.querySelector('.nav');

  if (burger && nav) {
    burger.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('nav--open');
      burger.setAttribute('aria-expanded', String(isOpen));
      burger.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
    });
  }

  /* ==========================================
     Каталог
     ========================================== */

  const productsContainer = document.querySelector('[data-products]');
  if (!productsContainer) return;

  const countEl = document.querySelector('[data-products-count]');
  const categorySelect = document.querySelector('[data-filter-category]');
  const manufacturerSelect = document.querySelector('[data-filter-manufacturer]');
  const priceMinInput = document.querySelector('[data-filter-price-min]');
  const priceMaxInput = document.querySelector('[data-filter-price-max]');
  const resetButton = document.querySelector('[data-filter-reset]');

  const priceFormatter = new Intl.NumberFormat('ru-RU');

  let products = [];

  fetch('data/products.json')
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((data) => {
      products = Array.isArray(data) ? data : [];

      if (products.length === 0) {
        showStub('Каталог пока пуст', 'Catalog is empty for now');
        return;
      }

      fillManufacturers(products);
      applyCategoryFromUrl();
      bindFilters();
      render();
    })
    .catch(() => {
      showStub('Не удалось загрузить каталог', 'Failed to load the catalog');
    });

  /* ------------------------------------------
     Фильтры
     ------------------------------------------ */

  function fillManufacturers(list) {
    if (!manufacturerSelect) return;

    const names = [...new Set(list.map((item) => item.manufacturer).filter(Boolean))];
    names.sort((a, b) => a.localeCompare(b, 'ru'));

    for (const name of names) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      manufacturerSelect.append(option);
    }
  }

  function applyCategoryFromUrl() {
    if (!categorySelect) return;

    const category = new URLSearchParams(window.location.search).get('category');
    if (!category) return;

    const hasOption = [...categorySelect.options].some((option) => option.value === category);
    if (hasOption) categorySelect.value = category;
  }

  function bindFilters() {
    for (const control of [categorySelect, manufacturerSelect]) {
      control?.addEventListener('change', render);
    }

    for (const input of [priceMinInput, priceMaxInput]) {
      input?.addEventListener('input', render);
    }

    resetButton?.addEventListener('click', () => {
      if (categorySelect) categorySelect.value = '';
      if (manufacturerSelect) manufacturerSelect.value = '';
      if (priceMinInput) priceMinInput.value = '';
      if (priceMaxInput) priceMaxInput.value = '';
      render();
    });
  }

  function getFiltered() {
    const category = categorySelect?.value ?? '';
    const manufacturer = manufacturerSelect?.value ?? '';
    const min = Number.parseFloat(priceMinInput?.value ?? '');
    const max = Number.parseFloat(priceMaxInput?.value ?? '');

    return products.filter((item) => {
      if (category && item.category !== category) return false;
      if (manufacturer && item.manufacturer !== manufacturer) return false;

      const price = Number(item.price_rub);
      if (Number.isFinite(min) && price < min) return false;
      if (Number.isFinite(max) && price > max) return false;

      return true;
    });
  }

  /* ------------------------------------------
     Рендер
     ------------------------------------------ */

  function render() {
    const filtered = getFiltered();

    updateCount(filtered.length);

    if (filtered.length === 0) {
      showStub('Ничего не найдено', 'Nothing found');
      return;
    }

    productsContainer.classList.add('grid');
    productsContainer.replaceChildren(...filtered.map(createCard));
  }

  function updateCount(total) {
    if (!countEl) return;

    countEl.replaceChildren(
      text('Найдено: '),
      el('strong', { text: String(total) }),
      text(` ${pluralizeProducts(total)}`),
      el('span', { className: 'en', text: `Found: ${total} product${total === 1 ? '' : 's'}` })
    );
  }

  function createCard(product) {
    const card = el('article', { className: 'card' });

    card.append(
      el('img', {
        className: 'card__img',
        attrs: {
          src: `images/${product.image ?? ''}`,
          alt: product.name_ru ?? '',
          loading: 'lazy'
        }
      }),
      bilingual('h3', 'card__title', product.name_ru, product.name_en),
      el('div', {
        className: 'card__meta',
        children: [
          el('span', { className: 'card__tag', text: product.manufacturer ?? '' }),
          el('span', { className: 'card__tag', text: product.country ?? '' })
        ]
      }),
      bilingual('p', 'card__text', product.description_ru, product.description_en),
      el('p', { className: 'card__price', text: formatPrice(product.price_rub) }),
      el('div', {
        className: 'card__actions',
        children: [
          el('button', {
            className: 'btn btn--sm',
            attrs: { type: 'button' },
            children: [text('Подробнее'), el('span', { className: 'en', text: 'Learn more' })],
            onClick: () => openModal(product)
          })
        ]
      })
    );

    return card;
  }

  function showStub(ru, en) {
    productsContainer.classList.remove('grid');
    productsContainer.replaceChildren(
      bilingual('p', 'products__empty', ru, en)
    );
  }

  /* ------------------------------------------
     Модальное окно
     ------------------------------------------ */

  const modal = document.querySelector('[data-modal]');
  const modalDialog = modal?.querySelector('[data-modal-dialog]');
  const modalContent = modal?.querySelector('[data-modal-content]');
  const modalCloseButton = modal?.querySelector('[data-modal-close]');

  let lastFocused = null;

  if (modal) {
    modalCloseButton?.addEventListener('click', closeModal);

    modal.addEventListener('click', (event) => {
      if (!modalDialog?.contains(event.target)) closeModal();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('modal--open')) closeModal();
    });
  }

  function openModal(product) {
    if (!modal || !modalContent) return;

    modalContent.replaceChildren(
      el('div', {
        className: 'modal__media',
        children: [
          el('img', {
            attrs: { src: `images/${product.image ?? ''}`, alt: product.name_ru ?? '' }
          })
        ]
      }),
      bilingual('h2', 'modal__title', product.name_ru, product.name_en, 'modal-title'),
      el('div', {
        className: 'card__meta',
        children: [
          el('span', { className: 'card__tag', text: product.manufacturer ?? '' }),
          el('span', { className: 'card__tag', text: product.country ?? '' })
        ]
      }),
      section('Происхождение', 'Origin', product.origin),
      section('Описание', 'Description', product.description_ru, product.description_en),
      el('p', { className: 'modal__price', text: formatPrice(product.price_rub) }),
      el('div', {
        className: 'modal__actions',
        children: [
          el('button', {
            className: 'btn',
            attrs: { type: 'button' },
            children: [text('Добавить в корзину'), el('span', { className: 'en', text: 'Add to cart' })]
          })
        ]
      })
    );

    lastFocused = document.activeElement;
    modal.hidden = false;
    // Перерисовка перед снятием прозрачности, иначе transition не проигрывается
    void modal.offsetWidth;
    modal.classList.add('modal--open');
    document.body.classList.add('no-scroll');
    modalCloseButton?.focus();
  }

  function closeModal() {
    if (!modal) return;

    modal.classList.remove('modal--open');
    modal.hidden = true;
    document.body.classList.remove('no-scroll');

    if (lastFocused instanceof HTMLElement) lastFocused.focus();
    lastFocused = null;
  }

  function section(titleRu, titleEn, bodyRu, bodyEn) {
    const wrapper = el('div', { className: 'modal__section' });

    wrapper.append(
      bilingual('h3', 'modal__section-title', titleRu, titleEn),
      bodyEn === undefined
        ? el('p', { text: bodyRu ?? '' })
        : bilingual('p', '', bodyRu, bodyEn)
    );

    return wrapper;
  }

  /* ------------------------------------------
     Утилиты
     ------------------------------------------ */

  function el(tag, { className, text: content, attrs, children, onClick } = {}) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    }
    if (children) node.append(...children);
    if (onClick) node.addEventListener('click', onClick);

    return node;
  }

  function text(value) {
    return document.createTextNode(value);
  }

  function bilingual(tag, className, ru, en, id) {
    const node = el(tag, { className: className || undefined, text: ru ?? '' });
    if (id) node.id = id;
    if (en) node.append(el('span', { className: 'en', text: en }));
    return node;
  }

  function formatPrice(value) {
    const price = Number(value);
    return Number.isFinite(price) ? `${priceFormatter.format(price)} ₽` : '';
  }

  function pluralizeProducts(count) {
    const mod100 = count % 100;
    const mod10 = count % 10;

    if (mod100 >= 11 && mod100 <= 14) return 'товаров';
    if (mod10 === 1) return 'товар';
    if (mod10 >= 2 && mod10 <= 4) return 'товара';
    return 'товаров';
  }
})();
