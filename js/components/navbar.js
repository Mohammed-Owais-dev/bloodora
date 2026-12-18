(() => {
  const nav = document.getElementById('nav');
  const menu = document.querySelector('.menu');
  if (!nav) return;

  const inPages = /\/pages\//.test(window.location.pathname);
  const root = inPages ? '' : 'pages/';
  const here = window.location.pathname.split('/').pop() || 'index.html';
  const pageUrl = page => root + page;

  // Mobile navigation should work independently of authentication.
  menu?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });

  const addLink = (page, label, first = false) => {
    const existing = [...nav.querySelectorAll('a')].find(a =>
      (a.getAttribute('href') || '').split('#')[0].endsWith(page)
    );
    if (existing) return existing;
    const link = document.createElement('a');
    link.href = pageUrl(page);
    link.textContent = label;
    if (first) nav.prepend(link);
    else nav.append(link);
    return link;
  };

  // Public links are always rendered, including for signed-out visitors.
  addLink('index.html', 'Home', true).href = inPages ? '../index.html' : 'index.html';
  addLink('contact.html', 'Contact');

  const loginLink = addLink('login.html', 'Log in');
  const moveLoginLast = () => {
    const login = nav.querySelector('a[href$="login.html"]');
    if (login) nav.append(login);
  };
  moveLoginLast();

  document.body.classList.add('page-' + here.replace('.html', ''));
  nav.querySelectorAll('a').forEach(link => {
    const href = link.getAttribute('href') || '';
    if (href.split('#')[0].endsWith(here)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  // Authentication only changes the optional account controls. It must never
  // prevent the public navigation from rendering or working.
  (async () => {
    let session = null;
    try {
      const result = await db.auth.getSession();
      session = result?.data?.session || null;
    } catch (error) {
      console.warn('Could not read sign-in session; showing public navigation.', error);
      return;
    }

    if (!session) return;

    nav.querySelectorAll('a[href$="login.html"]').forEach(a => a.remove());
    nav.querySelectorAll('a[href$="register.html"]').forEach(a => {
      a.href = pageUrl('account.html#donor');
      a.textContent = 'Donate';
    });
    addLink('account.html#donor', 'Donate');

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
      const loginUrl = new URL(pageUrl('login.html'), window.location.href).href;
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
        window.location.replace(loginUrl);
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
    nav.append(profile);

    try {
      const { data: role } = await db.from('profiles').select('role')
        .eq('id', session.user.id).maybeSingle();
      if (role?.role) {
        const dashboard = document.createElement('a');
        dashboard.href = pageUrl(role.role + '-dashboard.html');
        dashboard.textContent = 'Dashboard';
        nav.insertBefore(dashboard, profile);
      }
    } catch (error) {
      console.warn('Could not load account role; profile menu remains available.', error);
    }
  })();
})();
