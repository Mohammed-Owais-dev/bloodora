(async () => {
  await requireUser();

  const form = document.getElementById('security-form');
  if (!form) return;

  const password = document.getElementById('new-password');
  const confirm = document.getElementById('confirm-password');
  const submit = document.getElementById('security-submit');
  const status = document.getElementById('msg');
  const match = document.getElementById('password-match');
  const strengthFill = document.getElementById('strength-fill');
  const strengthLabel = document.getElementById('strength-label');

  const setStatus = (message, isError = false) => {
    status.textContent = message;
    status.classList.toggle('error', isError);
  };

  document.querySelectorAll('[data-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.toggle);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + (input.id === 'new-password' ? 'new password' : 'confirmation password'));
      input.focus();
    });
  });

  const rules = {
    length: value => value.length >= 8,
    upper: value => /[A-Z]/.test(value),
    lower: value => /[a-z]/.test(value),
    number: value => /[0-9]/.test(value),
    symbol: value => /[^A-Za-z0-9]/.test(value)
  };

  function updateStrength() {
    const value = password.value;
    let score = 0;
    for (const [name, test] of Object.entries(rules)) {
      const passed = test(value);
      document.querySelector('[data-rule="' + name + '"]')?.classList.toggle('met', passed);
      if (passed) score++;
    }

    const percent = value ? score * 20 : 0;
    strengthFill.style.width = percent + '%';
    const labels = ['Not entered', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
    strengthLabel.textContent = labels[score];
    strengthFill.style.background = score >= 4 ? '#23804f' : score >= 3 ? '#c18a28' : '#c24a61';

    if (!confirm.value) {
      match.textContent = '';
    } else if (password.value === confirm.value) {
      match.textContent = 'Passwords match.';
      match.style.color = '#236c48';
    } else {
      match.textContent = 'Passwords do not match yet.';
      match.style.color = '#a20d2c';
    }
  }

  password.addEventListener('input', updateStrength);
  confirm.addEventListener('input', updateStrength);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    setStatus('');

    if (password.value.length < 8) {
      setStatus('Use at least 8 characters for your new password.', true);
      password.focus();
      return;
    }
    if (password.value !== confirm.value) {
      setStatus('The new password and confirmation do not match.', true);
      confirm.focus();
      return;
    }
    if (password.value === confirm.value && !password.value) {
      setStatus('Enter a new password first.', true);
      password.focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Updating password…';
    try {
      const { error } = await db.auth.updateUser({ password: password.value });
      if (error) throw error;
      form.reset();
      updateStrength();
      setStatus('Your password has been updated successfully.');
    } catch (error) {
      setStatus('Password could not be updated: ' + (error?.message || 'Please try again.'), true);
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Update password <span aria-hidden="true">→</span>';
    }
  });

  updateStrength();
})();