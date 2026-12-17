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

const googleButton = document.querySelector('#google-login');
googleButton.addEventListener('click', async () => {
  googleButton.disabled = true;
  try {
    const { error } = await db.auth.signInWithOAuth({provider:'google', options:{redirectTo: new URL('google-callback.html', location.href).href}});
    if (error) throw error;
  } catch (e) { say(e.message || 'Google sign-in failed.'); googleButton.disabled = false; }
});
