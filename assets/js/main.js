(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /* Header, back-to-top and timeline progress share one scroll handler ----- */
  const header = $('.site-header');
  const toTop = $('.to-top');
  const timeline = $('.timeline');
  const timelineItems = $$('li', timeline);

  let ticking = false;

  function onScroll() {
    ticking = false;
    header.classList.toggle('is-stuck', window.scrollY > 8);
    toTop.classList.toggle('is-visible', window.scrollY > window.innerHeight);

    const readingLine = window.innerHeight * 0.65;
    const { top, height } = timeline.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (readingLine - top) / height));
    timeline.style.setProperty('--progress', progress.toFixed(3));
    timelineItems.forEach((item) => {
      item.classList.toggle('is-passed', item.getBoundingClientRect().top + 14 < readingLine);
    });
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(onScroll);
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate);
  onScroll();

  /* Mobile menu ------------------------------------------------------------- */
  const menuToggle = $('.menu-toggle');
  const nav = $('.site-nav');
  const pageRegions = [$('main'), $('.site-footer')];

  function setMenu(open) {
    header.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.style.overflow = open ? 'hidden' : '';
    pageRegions.forEach((region) => { region.inert = open; });
  }

  menuToggle.addEventListener('click', () => {
    setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.classList.contains('is-open')) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  window.matchMedia('(min-width: 881px)').addEventListener('change', (event) => {
    if (event.matches) setMenu(false);
  });

  /* Active navigation state -------------------------------------------------- */
  const navLinks = $$('.nav-list a');

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      const link = navLinks.find((a) => a.hash === `#${target.id}`);
      if (!link) return;
      if (isIntersecting) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-45% 0px -55% 0px' });

  $$('main section[id]').forEach((section) => sectionObserver.observe(section));

  /* Scroll reveals ------------------------------------------------------------ */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('is-in');
      revealObserver.unobserve(target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  $$('[data-reveal]').forEach((element) => revealObserver.observe(element));

  /* Hero editor: follow one request through the stack ------------------------ */
  const tabList = $('.stack-tabs');
  const tabs = $$('[role="tab"]', tabList);

  function selectTab(index, moveFocus) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).classList.toggle('is-active', selected);
    });
    tabList.style.setProperty('--step', index);
    if (moveFocus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(index));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const target = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      selectTab(target, true);
    });
  });

  /* Time in current role, counted from the November 2024 start --------------- */
  const tenure = $('#tenure');
  const now = new Date();
  const months = (now.getFullYear() - 2024) * 12 + now.getMonth() - 10;
  const plural = (count, unit) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  tenure.textContent = [
    plural(Math.floor(months / 12), 'year'),
    months % 12 ? plural(months % 12, 'month') : '',
  ].filter(Boolean).join(', ');

  $('#year').textContent = now.getFullYear();

  /* Copy email ----------------------------------------------------------------- */
  const copyButton = $('.copy-btn');
  const copyStatus = $('.copy-status');

  if (navigator.clipboard) {
    copyButton.hidden = false;
    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copyButton.dataset.copy);
        copyButton.textContent = 'Copied';
        copyStatus.textContent = 'Email address copied';
      } catch {
        copyButton.textContent = 'Copy failed';
        copyStatus.textContent = 'Could not copy the email address';
      }
      setTimeout(() => {
        copyButton.textContent = 'Copy';
        copyStatus.textContent = '';
      }, 2000);
    });
  }

  /* Contact form (Formspree) ---------------------------------------------------- */
  const form = $('.contact-form');
  const status = $('.form-status');
  const submit = $('button[type="submit"]', form);
  const fields = $$('[required]', form);

  const messages = {
    name: 'Enter your name.',
    email: 'Enter a valid email address, like name@example.com.',
    message: 'Write a short message.',
  };

  function validate(field) {
    const valid = field.checkValidity() && field.value.trim() !== '';
    field.setAttribute('aria-invalid', String(!valid));
    document.getElementById(`${field.id}-error`).textContent = valid ? '' : messages[field.name];
    return valid;
  }

  function setStatus(state, text) {
    status.dataset.state = state;
    status.textContent = text;
  }

  form.noValidate = true;

  fields.forEach((field) => {
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(field);
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setStatus('', '');

    const invalid = fields.filter((field) => !validate(field));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Sending…';

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Formspree responded with ${response.status}`);
      form.reset();
      setStatus('success', 'Message sent to babureddynr1@gmail.com. Thank you, I’ll reply by email.');
    } catch {
      setStatus('error', 'Your message didn’t send. Please try again, or email babureddynr1@gmail.com.');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send message';
    }
  });
})();
