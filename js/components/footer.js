(() => {
  const style = document.createElement('style');
  style.textContent = `
    footer {display:grid!important;grid-template-columns:2fr 1fr 1fr;gap:2rem;padding:2rem max(6%, 1.25rem)!important;background:#300b15;color:#fff;align-items:start}
    footer > div {display:flex;flex-direction:column;gap:.65rem;min-width:0}
    footer h3 {margin:0 0 .35rem;color:inherit}
    footer a {display:block;color:#ffe0e6;text-decoration:none}
    footer a:hover {text-decoration:underline}
    footer span {line-height:1.6}
    @media(max-width:650px){footer{grid-template-columns:1fr;gap:1.5rem}}
  `;
  document.head.append(style);
  const root = location.pathname.includes('/pages/') ? '' : 'pages/';
  const footer = document.querySelector('footer') || document.body.appendChild(document.createElement('footer'));
  const link = (page, text) => `<a href="${root}${page}.html">${text}</a>`;
  footer.innerHTML = `
    <div><h3>BloodLink</h3><span>In an emergency, contact your hospital or call 108 for an ambulance.</span></div>
    <div><h3>Get blood</h3>${link('find-blood', 'Find blood')}${link('blood-banks', 'Blood banks')}${link('emergency-request', 'Emergency request')}</div>
    <div><h3>Take part</h3>${link('account', 'Donate blood')}${link('camps', 'Donation camps')}${link('contact', 'Contact')}${link('terms', 'Terms and Conditions')}</div>`;
})();