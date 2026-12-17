const form = $('form');
async function go(method) {
  if (!form.reportValidity()) return;
  const { data, error } = await Auth[method](form.email.value, form.password.value);
  if (error) return say(error.message);
  if (!data.session) return say('Check your email to confirm your account, then log in.');
  const next = new URLSearchParams(location.search).get('next');
  location.href = /^[a-z-]+\.html$/.test(next) ? next : '../index.html';
}
form.onsubmit = e => { e.preventDefault(); go('signIn'); };
