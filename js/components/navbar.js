const menu = document.querySelector('.menu');
menu?.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
});

(async () => {
  const inPages = location.pathname.includes('/pages/');
  const root = inPages ? '' : 'pages/';
  const nav = document.getElementById('nav');
  const here = location.pathname.split('/').pop() || 'index.html';
  document.body.classList.add('page-' + here.replace('.html', ''));
  const makeLink = (page, label, parent = nav) => {
    const a = Object.assign(document.createElement('a'), { href: root + page, textContent: label });
    parent.append(a);
    return a;
  };

  const home = Object.assign(document.createElement('a'), {
    href: inPages ? '../index.html' : 'index.html', textContent: 'Home'
  });
  nav.prepend(home);
  if (!nav.querySelector('a[href$="contact.html"]')) makeLink('contact.html', 'Contact');
  const loginLink = nav.querySelector('a[href$="login.html"]');
  if (loginLink) nav.append(loginLink);
  const { data: { session } } = await db.auth.getSession();

  if (!session) {
    nav.querySelector('a[href$="login.html"]')?.setAttribute('aria-current', here === 'login.html' ? 'page' : '');
    return;
  }

  nav.querySelectorAll('a[href$="login.html"]').forEach(a => a.remove());
  nav.querySelectorAll('a[href$="register.html"]').forEach(a => { a.href = root + 'account.html#donor'; a.textContent = 'Donate'; });
  if (!nav.querySelector('a[href$="account.html#donor"]')) makeLink('account.html#donor', 'Donate');
  const profile = document.createElement('div');
  profile.className = 'profile-menu';
  const toggle = document.createElement('button');
  toggle.className = 'profile-trigger';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Open profile menu');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"></path></svg>';
  const dropdown = document.createElement('div');
  dropdown.className = 'profile-dropdown';
  dropdown.hidden = true;
  const item = (page, label) => {
    const a = document.createElement('a');
    a.href = root + page;
    a.textContent = label;
    dropdown.append(a);
  };
  item('account.html', 'Profile');
  item('security.html', 'Security');
  item('notifications.html', 'Notifications');
  const logout = document.createElement('button');
  logout.type = 'button';
  logout.textContent = 'Logout';
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    logout.textContent = 'Logging out…';
    const loginUrl = new URL(root + 'login.html', window.location.href).href;

    try {
      // Sign out this browser's session through Supabase first.
      const { error } = await db.auth.signOut({ scope: 'local' });
      if (error && !/auth session missing/i.test(error.message || '')) {
        throw error;
      }
    } catch (error) {
      // Even if the session has expired or Supabase cannot revoke it,
      // remove this project's persisted browser token below.
      console.warn('Supabase sign-out response:', error?.message || error);
    }

    try {
      // Supabase JS v2 persists the session under this project-specific key.
      const authKey = 'sb-lpzmbspvagjlggpsijyh-auth-token';
      localStorage.removeItem(authKey);
      sessionStorage.removeItem(authKey);
    } catch (storageError) {
      console.warn('Could not clear persisted auth storage:', storageError);
    }

    // Replace the current page so Back does not restore an authenticated view.
    window.location.replace(loginUrl);
  });
  dropdown.append(logout);
  toggle.onclick = () => {
    const open = dropdown.hidden;
    dropdown.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  document.addEventListener('click', e => {
    if (!profile.contains(e.target)) {
      dropdown.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
  profile.append(toggle, dropdown);
  nav.append(profile);

  const { data: role } = await db.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
  if (role?.role) {
    const dashboard = makeLink(role.role + '-dashboard.html', 'Dashboard', nav);
    nav.insertBefore(dashboard, profile);
  }
  nav.querySelectorAll('a').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (href.endsWith(here)) a.setAttribute('aria-current', 'page');
  });
})();
// Keep the login tab last for signed-out visitors, even after dynamic links.
(() => {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const keepLoginLast = () => {
    const login = nav.querySelector('a[href$="login.html"]');
    if (login && nav.lastElementChild !== login) nav.append(login);
  };
  keepLoginLast();
  new MutationObserver(keepLoginLast).observe(nav, { childList: true });
})();
