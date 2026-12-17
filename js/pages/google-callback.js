(async () => {
  const status = document.querySelector('#status');
  try {
    const { data: { session }, error } = await db.auth.getSession();
    if (error) throw error;
    if (!session) throw new Error('No sign-in session. Please try again.');
    const { data: account, error: lookupError } = await db.from('accounts').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (lookupError) throw lookupError;
    location.replace(account ? '../index.html' : 'register.html');
  } catch (e) { status.textContent = e.message || 'Unable to complete sign-in.'; }
})();
