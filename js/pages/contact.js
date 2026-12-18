(() => {
  const form = document.getElementById('contact-form');
  if (!form) return;
  const message = form.elements.message;
  const count = document.getElementById('contact-count');
  const status = document.getElementById('contact-status');
  const preview = document.getElementById('contact-preview');
  const output = document.getElementById('contact-output');
  const copy = document.getElementById('contact-copy');
  const year = document.getElementById('contact-year');

  if (year) year.textContent = new Date().getFullYear();
  const updateCount = () => { count.textContent = String(message.value.length); };
  message.addEventListener('input', updateCount);
  form.addEventListener('reset', () => {
    window.setTimeout(() => {
      updateCount();
      preview.hidden = true;
      status.textContent = '';
    }, 0);
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const prepared = [
      'BloodOra support message',
      'Name: ' + values.get('name').trim(),
      'Email: ' + values.get('email').trim(),
      'Topic: ' + values.get('topic'),
      'Subject: ' + values.get('subject').trim(),
      '',
      'Message:',
      values.get('message').trim()
    ].join('\n');
    output.value = prepared;
    preview.hidden = false;
    status.textContent = 'Your message has been prepared. Copy it below to share it.';
    preview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      copy.textContent = 'Copied!';
      status.textContent = 'Message copied to clipboard.';
    } catch {
      output.focus();
      output.select();
      const copied = document.execCommand('copy');
      status.textContent = copied ? 'Message copied to clipboard.' : 'Select the message above and copy it manually.';
      copy.textContent = copied ? 'Copied!' : 'Select to copy';
    }
  });
})();