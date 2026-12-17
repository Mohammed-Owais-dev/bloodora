(async () => {
  await requireUser();
  const form = $('form');
  form.onsubmit = async e => {
    e.preventDefault();
    if (form.password.value !== form.confirm.value) return say('The passwords do not match.');
    const { error } = await db.auth.updateUser({ password: form.password.value });
    if (error) return say(`Password could not be updated: ${error.message}`);
    form.reset();
    say('Your password has been updated.');
  };
})();