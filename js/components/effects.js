document.documentElement.classList.add('js');

// Reveal sections as they scroll into view
const watcher = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    e.target.classList.add('show');
    watcher.unobserve(e.target);
  }
}, { threshold: .15 });
document.querySelectorAll('.reveal').forEach(el => watcher.observe(el));

// Button ripple
document.addEventListener('pointerdown', e => {
  const btn = e.target.closest('.btn');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.left = `${e.clientX - r.left}px`;
  dot.style.top = `${e.clientY - r.top}px`;
  btn.append(dot);
  setTimeout(() => dot.remove(), 600);
});

// Hero glow follows the pointer
const hero = document.querySelector('.hero');
hero?.addEventListener('pointermove', e => {
  const r = hero.getBoundingClientRect();
  hero.style.setProperty('--x', `${e.clientX - r.left}px`);
  hero.style.setProperty('--y', `${e.clientY - r.top}px`);
});
