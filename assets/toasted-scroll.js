
(() => {

  const path = window.location.pathname
    .replace(/\/+$/, '') || '/';

  const allowedPage =
    path === '/' ||
    path.startsWith('/products/') ||
    path === '/pages/bundle-builder' ||
    path === '/collections/shop-all' ||
    path === '/collections/all' ||
    path === '/collections';

  if (!allowedPage) return;

  const mobile = matchMedia('(max-width: 1023px)');
  const reduced = matchMedia(
    '(prefers-reduced-motion: reduce)'
  );

  let items = [];
  let frame = 0;
  let observer = null;
  let lastScroll = window.scrollY;
  let scrollingDown = false;

  const completed = new WeakSet();
  const activeMobile = new Set();

  const excluded = [
    'header',
    'footer',
    'nav',
    'dialog',
    'form',
    'label',
    'select',
    'button',
    'summary',
    '.button',
    '.swiper',
    '.swiper-slide',
    'gruns-gallery-carousel',
    '.faq-item',
    '.accordion-item',
    '.faq-item__trigger',
    '.accordion-item__trigger',
    '[aria-hidden="true"]',
    '[role="dialog"]',
    '[hidden]',
    '[data-scroll-static]'
  ].join(',');

  const cardSelector = [
    '.product-card',
    '.product-card-simple',
    '.feature-card',
    '.info-card',
    '.ingredient-card',
    '.feature-story-card',
    '.story-tile-text',
    '.promo-card',
    '.flavor-row > .shopify-block > div',
    '.flavor-row > div:not(.shopify-block)',
    '[data-bundle-card]',
    '[data-scroll-block]'
  ].join(',');

  const badgeSelector = [
    '.mood-item',
    '.icon-badge-card'
  ].join(',');

  const headingSelector = [
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    '.section-heading',
    '[role="heading"]',
    '[class*="font-heading--family"]',
    '.quality-badges-content > div:first-child',
    '[data-scroll-text]'
  ].join(',');

  const copySelector = [
    '.gruns-drink-better div[class*="leading-[1.5]"]',
    '.gruns-social-proof div[class*="leading-[1.5]"]',
    '.quality-badges-content > div:not(:first-child)',
    '.content-banner p',
    '.gruns-collage-callout p',
    '.ingredient-highlights div[class*="leading-[1.5]"]',
    '[data-scroll-copy]'
  ].join(',');

  const artworkSelector = [
    '.gruns-drink-better img.object-contain',
    '.gruns-drink-better video.object-contain',
    '[data-scroll-image]'
  ].join(',');

  const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

  const properties = [
    '--toasted-layer-y',
    '--toasted-layer-scale',
    '--toasted-product-y',
    '--toasted-mobile-y',
    '--toasted-mobile-scale',
    '--toasted-mobile-delay'
  ];

  /*
   * Restore original layout.
   */

  function clearMotion(item) {

    item.y = 0;

    item.element.style.setProperty(
      '--toasted-layer-y', '0px'
    );

    item.element.style.setProperty(
      '--toasted-layer-scale', '1'
    );

    item.element.classList.remove(
      'toasted-mobile-enter'
    );

    if (item.product) {
      item.product.style.setProperty(
        '--toasted-product-y', '0px'
      );
    }

    activeMobile.delete(item.element);

  }

  function finish(item) {

    clearMotion(item);
    completed.add(item.element);

    if (observer) {
      observer.unobserve(item.element);
    }

  }

  function reset() {

    cancelAnimationFrame(frame);
    frame = 0;

    if (observer) {
      observer.disconnect();
      observer = null;
    }

    activeMobile.clear();

    document.querySelectorAll(
      '.toasted-layer-motion,' +
      '.toasted-layer-product,' +
      '.toasted-mobile-enter'
    ).forEach(element => {

      element.classList.remove(
        'toasted-layer-motion',
        'toasted-layer-product',
        'toasted-mobile-enter'
      );

      properties.forEach(property => {
        element.style.removeProperty(property);
      });

    });

    items = [];

  }

  /*
   * Protect theme functionality.
   */

  function canAnimate(element) {

    if (!element || element.closest(excluded)) {
      return false;
    }

    const style = getComputedStyle(element);

    if (
      style.display === 'none' ||
      style.display === 'contents' ||
      style.display === 'inline' ||
      style.visibility === 'hidden' ||
      style.position === 'fixed' ||
      style.position === 'sticky'
    ) return false;

    if (
      style.translate &&
      style.translate !== 'none'
    ) return false;

    if (
      style.scale &&
      style.scale !== 'none'
    ) return false;

    return true;

  }

  /*
   * Register independent animation blocks.
   */

  function add(element, type, order = 0) {

    if (!canAnimate(element)) return;

    if (
      element.closest('.toasted-layer-motion') ||
      element.querySelector('.toasted-layer-motion')
    ) return;

    const headings = element.matches(headingSelector)
      ? [element]
      : Array.from(
          element.querySelectorAll(headingSelector)
        );

    const largeHeading = headings.some(heading =>
      heading.getClientRects().length &&
      parseFloat(
        getComputedStyle(heading).fontSize
      ) >= (mobile.matches ? 28 : 36)
    );

    const isQualityBadge = element.matches(
      '.icon-badge-card'
    );

    /*
     * Mobile:
     * Only animate major headings,
     * product cards and quality badges.
     */

    if (mobile.matches) {

      const allowedMobile =
        (
          (type === 'heading' || type === 'gallery') &&
          largeHeading
        ) ||
        (
          type === 'card' &&
          element.matches(
            '.product-card,' +
            '.product-card-simple,' +
            '.flavor-row > .shopify-block > div,' +
            '.flavor-row > div:not(.shopify-block),' +
            '[data-bundle-card]'
          )
        ) ||
        isQualityBadge;

      if (!allowedMobile) return;

      if (
        element.closest(
          '.faq-pills-grid, .ingredient-highlights'
        )
      ) return;

    }

    let product = null;

    if (type === 'card' && !mobile.matches) {

      product = element.querySelector(
        'img.product-card__image'
      );

      if (product && canAnimate(product)) {

        product.classList.add(
          'toasted-layer-product'
        );

      } else {
        product = null;
      }

    }

    element.classList.add(
      'toasted-layer-motion'
    );

    items.push({
      element,
      product,
      type,
      order,
      largeHeading,
      isQualityBadge,
      y: 0
    });

  }

  /*
   * Independent card and badge timing.
   */

  function addGroup(section, selector, type) {

    const groups = new Map();

    section.querySelectorAll(selector)
      .forEach(element => {

        const parent = element.parentElement;

        const group =
          parent?.classList.contains('shopify-block')
            ? parent.parentElement
            : parent;

        const index = groups.get(group) || 0;

        groups.set(group, index + 1);

        add(element, type, index % 4);

      });

  }

  /*
   * Downward entrance motion only.
   *
   * Motion progressively reaches zero
   * at the center zone.
   */

  function getMotion(position, order, stagger) {

    if (position <= 0.70) return 0;

    let amount = clamp(
      (position - 0.70) / 0.40,
      0,
      1
    );

    const phase =
      clamp(order, 0, 3) * stagger;

    amount = Math.pow(
      amount,
      1 / (1 + phase)
    );

    return amount * amount * (3 - 2 * amount);

  }

  /*
   * Desktop layered parallax.
   */

  function updateDesktop() {

    if (reduced.matches) return;

    const height = window.innerHeight;
    const root = getComputedStyle(
      document.documentElement
    );

    function read(name, fallback) {

      const value = parseFloat(
        root.getPropertyValue(name)
      );

      return Number.isFinite(value)
        ? value
        : fallback;

    }

    const distances = {
      heading: read('--toasted-motion-heading', 24),
      copy: read('--toasted-motion-copy', 24),
      card: read('--toasted-motion-card', 65),
      badge: read('--toasted-motion-badge', 48),
      art: read('--toasted-motion-art', 45),
      banner: read('--toasted-motion-banner', 22),
      gallery: read('--toasted-motion-gallery', 38),
      'column-left': read('--toasted-motion-left', 35),
      'column-right': read('--toasted-motion-right', 50)
    };

    const headingScale = read(
      '--toasted-motion-heading-scale', 0.94
    );

    const productDistance = read(
      '--toasted-motion-product', 38
    );

    const qualityDistance = read(
      '--toasted-motion-quality', 65
    );

    const stagger = read(
      '--toasted-motion-stagger', 0.14
    );

    const qualityStagger = read(
      '--toasted-motion-quality-stagger', 0.40
    );

    const imageScale = read(
      '--toasted-motion-image-scale', 0.97
    );

    const changes = [];

    items.forEach(item => {

      if (completed.has(item.element)) return;

      const rect =
        item.element.getBoundingClientRect();

      if (!rect.width || !rect.height) return;

      const focused =
        item.element.matches(':focus-within');

      const naturalCenter =
        rect.top +
        rect.height / 2 -
        (focused ? 0 : item.y);

      const position = naturalCenter / height;

      /*
       * Once centered, permanently restore
       * the original layout.
       */

      if (focused || position <= 0.70) {

        changes.push({
          item,
          done: true
        });

        return;

      }

      if (!scrollingDown) {

        changes.push({
          item,
          done: rect.top < height,
          y: 0,
          scale: 1,
          productY: 0
        });

        return;

      }

      /*
       * Skip distant off-screen content.
       */

      if (rect.top - item.y > height * 1.5) {
        return;
      }

      const motion = getMotion(
        position,
        item.order,
        item.isQualityBadge
          ? qualityStagger
          : stagger
      );

      let y =
        motion * (distances[item.type] ?? 30);

      let scale = 1;
      let productY = 0;

      /*
       * Major heading magnification.
       */

      if (
        item.largeHeading &&
        (
          item.type === 'heading' ||
          item.type === 'gallery' ||
          item.type === 'column-left'
        )
      ) {

        scale =
          1 - motion * (1 - headingScale);

      }

      /*
       * Third-party-tested domino effect.
       */

      if (item.isQualityBadge) {
        y = motion * qualityDistance;
      }

      /*
       * Independent product movement.
       */

      if (item.type === 'card') {
        productY = -motion * productDistance;
      }

      /*
       * Foreground counter-parallax.
       */

      if (item.type === 'art') {

        y = -motion * distances.art;

        scale =
          1 - motion * (1 - imageScale);

      }

      changes.push({
        item,
        done: false,
        y,
        scale,
        productY
      });

    });

    changes.forEach(change => {

      const {
        item,
        done,
        y,
        scale,
        productY
      } = change;

      if (done) {
        finish(item);
        return;
      }

      item.y = y;

      item.element.style.setProperty(
        '--toasted-layer-y',
        `${y.toFixed(2)}px`
      );

      item.element.style.setProperty(
        '--toasted-layer-scale',
        scale.toFixed(4)
      );

      if (item.product) {

        item.product.style.setProperty(
          '--toasted-product-y',
          `${productY.toFixed(2)}px`
        );

      }

    });

  }

  /*
   * Mobile:
   * Lightweight one-time CSS animations.
   *
   * No continuous product counter-parallax.
   * No continuously moving text blocks.
   */

  function initializeMobile() {

    if (!('IntersectionObserver' in window)) {
      return;
    }

    const itemMap = new Map(
      items.map(item => [item.element, item])
    );

    observer = new IntersectionObserver(
      entries => {

        entries.forEach(entry => {

          if (!entry.isIntersecting) return;

          const item = itemMap.get(entry.target);

          if (
            !item ||
            completed.has(item.element)
          ) return;

          const height = window.innerHeight;

          const center =
            entry.boundingClientRect.top +
            entry.boundingClientRect.height / 2;

          /*
           * Never animate content already
           * centered or reached while scrolling up.
           */

          if (
            !scrollingDown ||
            center <= height * 0.70
          ) {

            finish(item);
            return;

          }

          completed.add(item.element);
          observer.unobserve(item.element);

          let distance = 8;
          let scale = 1;
          let delay = 0;

          if (
            item.type === 'heading' ||
            item.type === 'gallery'
          ) {

            distance = 6;
            scale = 0.98;

          }

          if (item.type === 'card') {

            distance = 10;
            delay = Math.min(
              item.order * 45, 90
            );

          }

          if (item.isQualityBadge) {

            distance = 10;
            delay = Math.min(
              item.order * 65, 130
            );

          }

          item.element.style.setProperty(
            '--toasted-mobile-y',
            `${distance}px`
          );

          item.element.style.setProperty(
            '--toasted-mobile-scale',
            scale
          );

          item.element.style.setProperty(
            '--toasted-mobile-delay',
            `${delay}ms`
          );

          activeMobile.add(item.element);

          item.element.classList.add(
            'toasted-mobile-enter'
          );

          item.element.addEventListener(
            'animationend',
            event => {

              if (
                event.target === item.element &&
                event.animationName ===
                  'toasted-mobile-entrance'
              ) {
                finish(item);
              }

            },
            { once: true }
          );

        });

      },
      {
        threshold: 0.05
      }
    );

    items.forEach(item => {

      if (completed.has(item.element)) return;

      const rect =
        item.element.getBoundingClientRect();

      /*
       * Keep initially visible content static.
       */

      if (rect.top < window.innerHeight) {

        finish(item);

      } else {

        observer.observe(item.element);

      }

    });

  }

  /*
   * Cancel mobile movement at the center
   * or immediately when scrolling upward.
   */

  function updateMobile() {

    if (!activeMobile.size) return;

    const height = window.innerHeight;

    activeMobile.forEach(element => {

      const item = items.find(
        entry => entry.element === element
      );

      if (!item) return;

      const rect =
        element.getBoundingClientRect();

      const center =
        rect.top + rect.height / 2;

      if (
        !scrollingDown ||
        center <= height * 0.70 ||
        element.matches(':focus-within')
      ) {
        finish(item);
      }

    });

  }

  /*
   * Scroll direction.
   */

  function onScroll() {

    const currentScroll =
      Math.max(0, window.scrollY);

    if (currentScroll !== lastScroll) {

      scrollingDown =
        currentScroll > lastScroll;

    }

    lastScroll = currentScroll;

    if (!frame) {

      frame = requestAnimationFrame(() => {

        frame = 0;

        if (mobile.matches) {

          updateMobile();

        } else {

          updateDesktop();

        }

      });

    }

  }

  /*
   * Initialize supported sections.
   */

  function initialize() {

    reset();

    if (reduced.matches) return;

    lastScroll = Math.max(0, window.scrollY);
    scrollingDown = false;

    const main = document.querySelector(
      '#MainContent'
    );

    if (!main) return;

    const sections = main.querySelectorAll(
      '.shopify-section'
    );

    sections.forEach(section => {

      /*
       * Bundle banner.
       * Keep text and arrow together.
       */

      if (!mobile.matches) {

        section.querySelectorAll(
          '.gruns-drink-better .group.relative > div.relative'
        ).forEach(element => {

          add(element, 'banner');

        });

      }

      /*
       * Gallery headings.
       * Never animate the carousel itself.
       */

      section.querySelectorAll(
        '.gruns-gallery .section-heading'
      ).forEach(element => {

        add(element, 'gallery');

      });

      /*
       * FAQ columns.
       * Desktop only.
       */

      if (!mobile.matches) {

        section.querySelectorAll(
          '.faq-pills-grid__inner'
        ).forEach(container => {

          const columns =
            Array.from(container.children);

          if (columns[0]) {
            add(columns[0], 'column-left', 0);
          }

          if (columns[1]) {
            add(columns[1], 'column-right', 2);
          }

        });

      }

      /*
       * Independent cards and badges.
       */

      addGroup(section, cardSelector, 'card');
      addGroup(section, badgeSelector, 'badge');

      /*
       * Related heading and description groups.
       * Do not group the entire section.
       */

      section.querySelectorAll(
        '.quality-badges-content,' +
        '.gruns-social-proof > div.relative.z-10 > div:first-child'
      ).forEach(element => {

        add(element, 'heading');

      });

      section.querySelectorAll(headingSelector)
        .forEach(element => {

          if (
            element.parentElement?.closest(
              headingSelector
            )
          ) return;

          const parent = element.parentElement;

          const visibleChildren = parent
            ? Array.from(parent.children).filter(
                child =>
                  getComputedStyle(child).display
                    !== 'none'
              )
            : [];

          if (
            parent &&
            visibleChildren.length === 2 &&
            visibleChildren.some(
              child => child.matches(copySelector)
            ) &&
            getComputedStyle(parent).backgroundImage
              === 'none' &&
            getComputedStyle(parent).backgroundColor
              === 'rgba(0, 0, 0, 0)'
          ) {

            add(parent, 'heading');

          } else {

            add(element, 'heading');

          }

        });

      /*
       * Remaining desktop-only effects.
       */

      if (!mobile.matches) {

        section.querySelectorAll(copySelector)
          .forEach(element => {

            if (
              element.closest(headingSelector)
            ) return;

            const heading =
              element.parentElement?.querySelector(
                headingSelector
              );

            if (heading) return;

            add(element, 'copy');

          });

        section.querySelectorAll(artworkSelector)
          .forEach(element => {

            if (
              element.closest(cardSelector) ||
              element.closest(badgeSelector) ||
              element.closest('[aria-hidden="true"]')
            ) return;

            if (
              getComputedStyle(element).objectFit
                === 'cover' &&
              !element.hasAttribute('data-scroll-image')
            ) return;

            add(element, 'art');

          });

        /*
         * Functional by Design.
         * Independent feature layers.
         */

        section.querySelectorAll(
          '.ingredient-highlights > div.relative'
        ).forEach(container => {

          const row = Array.from(
            container.children
          ).find(element =>
            element.classList.contains('flex-row')
          );

          if (!row) return;

          const columns =
            Array.from(row.children);

          [columns[0], columns[2]].forEach(
            (column, side) => {

              if (!column) return;

              const blocks = column.querySelectorAll(
                '.feature-highlight'
              );

              if (blocks.length) {

                blocks.forEach((block, index) => {

                  add(
                    block,
                    'badge',
                    (index + side) % 4
                  );

                });

              } else {

                add(
                  column,
                  side === 0
                    ? 'column-left'
                    : 'column-right',
                  side * 2
                );

              }

            }
          );

          const centerImage =
            columns[1]?.querySelector('img');

          if (centerImage) {
            add(centerImage, 'art');
          }

        });

      }

    });

    /*
     * Initialize without animating
     * the currently visible content.
     */

    if (mobile.matches) {

      initializeMobile();

    } else {

      items.forEach(item => {

        const rect =
          item.element.getBoundingClientRect();

        if (rect.top < window.innerHeight) {
          finish(item);
        }

      });

    }

  }

  /*
   * Lightweight event handling.
   */

  window.addEventListener(
    'scroll',
    onScroll,
    { passive: true }
  );

  mobile.addEventListener(
    'change',
    initialize
  );

  reduced.addEventListener(
    'change',
    initialize
  );

  document.addEventListener(
    'focusin',
    onScroll
  );

  document.addEventListener(
    'shopify:section:load',
    initialize
  );

  document.addEventListener(
    'shopify:section:unload',
    initialize
  );

  if (document.readyState === 'loading') {

    document.addEventListener(
      'DOMContentLoaded',
      initialize,
      { once: true }
    );

  } else {

    initialize();

  }

})();
