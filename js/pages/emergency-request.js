(async () => {
  const user = await requireUser();
  const form = document.querySelector('#blood-request-form');
  const submit = form.querySelector('[type="submit"]');
  const message = document.querySelector('#msg');
  const list = document.querySelector('#list');
  const refresh = document.querySelector('#refresh-requests');
  const say = text => { message.textContent = text; };
  const statusLabel = status => ({
    pending: 'Awaiting verification',
    verified: 'Verified',
    rejected: 'Not approved'
  }[String(status || '').toLowerCase()] || String(status || 'Unknown'));
  const statusClass = status => ({
    pending: 'pending',
    verified: 'verified',
    rejected: 'rejected'
  }[String(status || '').toLowerCase()] || 'unknown');

  async function show() {
    list.replaceChildren();
    const rows = await run(Requests.mine());
    if (!rows) {
      list.textContent = 'Unable to load your requests right now. Please refresh.';
      return;
    }
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'emergency-empty';
      empty.textContent = 'You have not submitted any blood requests yet.';
      list.append(empty);
      return;
    }
    rows.forEach(request => {
      const card = document.createElement('article');
      card.className = 'emergency-request-card';
      const top = document.createElement('div');
      top.className = 'emergency-request-top';
      const title = document.createElement('h3');
      title.textContent = request.blood_group + ' · ' + request.units + ' unit(s)';
      const badge = document.createElement('span');
      badge.className = 'emergency-status ' + statusClass(request.status);
      badge.textContent = statusLabel(request.status);
      top.append(title, badge);
      const details = document.createElement('p');
      details.textContent = request.hospital + ', ' + request.city;
      const date = document.createElement('small');
      date.textContent = 'Submitted ' + new Date(request.created_at).toLocaleString();
      card.append(top, details, date);
      list.append(card);
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form).entries());
    const phone = String(values.contact || '').replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{10,14}$/.test(phone)) {
      say('Enter a valid contact number with 10 to 15 digits.');
      form.elements.contact.focus();
      return;
    }
    if (!values.confirm) {
      say('Please confirm that the request details were checked with the hospital.');
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Submitting request…';
    say('Submitting your request securely…');
    try {
      const result = await db.from('requests').insert({
        user_id: user.id,
        city: String(values.city).trim(),
        blood_group: values.group,
        hospital: String(values.hospital).trim(),
        units: Number(values.units),
        contact: String(values.contact).trim()
      }).select('id').single();
      if (result.error) {
        say('Could not submit request: ' + result.error.message);
        return;
      }
      form.reset();
      say('Request submitted successfully. Reference: ' + result.data.id + '. It is awaiting verification. For immediate help, contact a hospital or blood bank directly.');
      await show();
    } catch (error) {
      say('Could not submit request: ' + (error.message || 'Please try again.'));
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Submit blood request <span aria-hidden="true">→</span>';
    }
  });

  refresh.addEventListener('click', async () => {
    refresh.disabled = true;
    refresh.textContent = 'Refreshing…';
    try { await show(); }
    finally { refresh.disabled = false; refresh.textContent = 'Refresh status ↻'; }
  });
  await show();
})();