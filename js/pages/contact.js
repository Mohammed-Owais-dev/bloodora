(() => {
  const form = document.getElementById('contact-form');
  if (!form) return;
  const message = form.elements.message;
  const count = document.getElementById('contact-count');
  const status = document.getElementById('contact-status');
  const year = document.getElementById('contact-year');

  if (year) year.textContent = new Date().getFullYear();
  const updateCount = () => { count.textContent = String(message.value.length); };
  message.addEventListener('input', updateCount);
  form.addEventListener('reset', () => {
    window.setTimeout(() => {
      updateCount();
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
    const recipient = 'bloodora.admin@gmail.com';
    const emailSubject = String(values.get('subject')).trim() || 'BloodOra support message';
    const mailto = 'mailto:' + recipient + '?subject=' + encodeURIComponent(emailSubject) + '&body=' + encodeURIComponent(prepared);
    status.textContent = 'Opening your email app. Review the message and press Send there.';
    window.location.href = mailto;
  });
})();