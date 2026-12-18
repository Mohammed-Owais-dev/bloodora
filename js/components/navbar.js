(() => {
  const nav = document.getElementById('nav');
  const menu = document.querySelector('.menu');
  if (!nav) return;

  const inPages = window.location.pathname.split('/').includes('pages');
  const base = inPages ? '../' : '';
  const pageUrl = (page) => base + 'pages/' + page;
  const homeUrl = base + 'index.html';
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';

  // Public navigation is built first and never depends on authentication.
  const publicLinks = [
    { href: homeUrl, label: 'Home', page: 'index.html' },
    { href: pageUrl('find-blood.html'), label: 'Find blood', page: 'find-blood.html' },
    { href: pageUrl('availability.html'), label: 'Availability', page: 'availability.html' },
    { href: pageUrl('blood-banks.html'), label: 'Blood banks', page: 'blood-banks.html' },
    { href: pageUrl('camps.html'), label: 'Camps', page: 'camps.html' },
    { href: pageUrl('register.html'), label: 'Donate', page: 'register.html' },
    { href: pageUrl('emergency-request.html'), label: 'Emergency', page: 'emergency-request.html' },
    { href: pageUrl('contact.html'), label: 'Contact', page: 'contact.html' },
    { href: pageUrl('login.html'), label: 'Log in', page: 'login.html', id: 'public-login-link' }
  ];

  nav.replaceChildren();
  for (const item of publicLinks) {
    const link = document.createElement('a');
    link.href = item.href;
    link.textContent = item.label;
    if (item.id) link.id = item.id;
    if (item.page === currentPage) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }

  menu?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });

  document.body.classList.add('page-' + currentPage.replace('.html', ''));

  // The public links above remain usable if Supabase is unavailable or the
  // visitor is signed out. Authentication only adds account-specific controls.
  (async () => {
    let session = null;
    try {
      if (!window.db?.auth?.getSession) return;
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      session = data?.session || null;
    } catch (error) {
      console.warn('Could not read sign-in session; keeping public navigation.', error);
      return;
    }

    if (!session) return;

    nav.querySelector('#public-login-link')?.remove();
    const donate = [...nav.querySelectorAll('a')].find(a => a.textContent === 'Donate');
    if (donate) {
      donate.href = pageUrl('account.html') + '#donor';
      donate.textContent = 'Donate';
    }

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

    const addProfileLink = (page, label) => {
      const link = document.createElement('a');
      link.href = pageUrl(page);
      link.textContent = label;
      dropdown.append(link);
    };
    addProfileLink('account.html', 'Profile');
    addProfileLink('security.html', 'Security');
    addProfileLink('notifications.html', 'Notifications');

    const logout = document.createElement('button');
    logout.type = 'button';
    logout.textContent = 'Logout';
    logout.addEventListener('click', async () => {
      logout.disabled = true;
      logout.textContent = 'Logging out…';
      try {
        await db.auth.signOut({ scope: 'local' });
      } catch (error) {
        console.warn('Local sign-out:', error?.message || error);
      } finally {
        try {
          const project = new URL(SUPABASE_URL).hostname.split('.')[0];
          const key = 'sb-' + project + '-auth-token';
          for (const storage of [localStorage, sessionStorage]) {
            for (let i = storage.length - 1; i >= 0; i--) {
              const name = storage.key(i);
              if (name === key || name?.startsWith(key + '.') || name === key + '-code-verifier') {
                storage.removeItem(name);
              }
            }
          }
        } catch (error) {
          console.warn('Could not clear local auth storage:', error);
        }
        window.location.replace(pageUrl('login.html'));
      }
    });
    dropdown.append(logout);

    toggle.addEventListener('click', () => {
      const open = dropdown.hidden;
      dropdown.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if (!profile.contains(event.target)) {
        dropdown.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    profile.append(toggle, dropdown);

    try {
      const { data: role, error } = await db.from('profiles').select('role')
        .eq('id', session.user.id).maybeSingle();
      if (error) throw error;
      if (role?.role) {
        const dashboard = document.createElement('a');
        dashboard.href = pageUrl(role.role + '-dashboard.html');
        dashboard.textContent = 'Dashboard';
        nav.append(dashboard);
      }
    } catch (error) {
      console.warn('Could not load account role; profile menu remains available.', error);
    }

    nav.append(profile);
  })();
})();
