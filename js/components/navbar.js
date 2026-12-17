const menu = document.querySelector('.menu');
menu.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});

// Show the right links for the person who is logged in
(async () => {
  const root = location.pathname.includes('/pages/') ? '' : 'pages/';
  const nav = document.getElementById('nav');
  const link = (page, text, parent = nav) => {
    const a = Object.assign(document.createElement('a'), { href: root + page, textContent: text });
    parent.append(a);
    return a;
  };
  const here = location.pathname.split('/').pop();
  document.body.classList.add('page-' + (here.replace('.html', '') || 'index'));
  const before = nav.querySelector('a[href$="login.html"]');
  const extra = [['contact.html', 'Contact']];
if (!nav.querySelector('a[href$="register.html"]')) extra.unshift(['account.html', 'Donate']);
for (const [page, text] of extra) nav.insertBefore(link(page, text), before);

  const { data } = await db.auth.getSession();
  if (data.session) {
    nav.querySelectorAll('a[href$="login.html"]').forEach(a => a.remove());
    nav.querySelectorAll('a[href$="register.html"]').forEach(a => { a.href = root + 'account.html#donor'; });
    link('account.html', 'My account');
    const { data: role } = await db.from('profiles').select('role').eq('id', data.session.user.id).maybeSingle();
    if (role) link(`${role.role}-dashboard.html`, 'Dashboard');
    link('login.html', 'Log out').onclick = async e => {
      e.preventDefault();
      await db.auth.signOut();
      location.href = root + 'login.html';
    };
  }
  nav.querySelector(`a[href$="${here}"]`)?.setAttribute('aria-current', 'page');
})();
// Home tab
(() => {
  const inPages = location.pathname.includes('/pages/');
  const home = Object.assign(document.createElement('a'), {
    href: inPages ? '../index.html' : 'index.html',
    textContent: 'Home'
  });
  if (!inPages) home.setAttribute('aria-current', 'page');
  document.getElementById('nav').prepend(home);
})();