(() => {
  const root = location.pathname.includes('/pages/') ? '' : 'pages/';
  const footer = document.querySelector('footer') || document.body.appendChild(document.createElement('footer'));
  const link = (page, text) => `<a href="${root}${page}.html">${text}</a>`;
  footer.innerHTML = `
    <div><h3>BloodLink</h3><span>In an emergency, contact your hospital or call 108 for an ambulance.</span></div>
    <div><h3>Get blood</h3>${link('find-blood', 'Find blood')}${link('blood-banks', 'Map and directions')}${link('emergency-request', 'Emergency request')}</div>
    <div><h3>Take part</h3>${link('account', 'Donate blood')}${link('camps', 'Donation camps')}${link('contact', 'Contact')}${link('terms', 'Terms and Conditions')}</div>`;
})();
