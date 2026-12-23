// للصفحات العادية (درس، قصة، لاعب): نفس مظهر الموقع المحفوظ، وزر المشاركة
(function () {
  'use strict';
  const pref = (key) => { try { return JSON.parse(localStorage.getItem('pref-' + key)); } catch { return null; } };
  const root = document.documentElement;
  root.dataset.theme = pref('theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  root.dataset.board = pref('board') || 'green';
  document.addEventListener('DOMContentLoaded', () => {
    const url = document.querySelector('link[rel=canonical]')?.href;
    for (const button of document.querySelectorAll('[data-share]')) {
      button.hidden = false;
      button.addEventListener('click', async () => {
        dispatchEvent(new CustomEvent('raqaati:track', { detail: { name: 'share', data: { item_id: location.pathname } } }));
        try {
          if (navigator.share) return await navigator.share({ title: document.title, url });
          await navigator.clipboard.writeText(url);
          button.textContent = 'انتسخ الرابط';
        } catch (e) { if (e.name !== 'AbortError') prompt('انسخ الرابط:', url); }
      });
    }
  });
})();
