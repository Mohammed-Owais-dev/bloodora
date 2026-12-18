(() => {
  if (document.getElementById('bloodora-ai-widget')) return;

  const API_BASE = 'https://bloodora-ai.onrender.com';
  const history = [];
  let busy = false;

  const root = document.createElement('div');
  root.id = 'bloodora-ai-widget';
  root.innerHTML = `
    <button class="boa-launcher" type="button" aria-label="Open BloodOra AI chat" aria-expanded="false">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></svg>
    </button>
    <section class="boa-panel" aria-label="BloodOra AI chat" aria-hidden="true">
      <header class="boa-header">
        <div class="boa-brand"><span class="boa-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8S5.5 10 5.5 14.2a6.5 6.5 0 0 0 13 0C18.5 10 12 2.8 12 2.8Z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.8 2.8"/></svg></span><span><strong>BloodOra AI</strong><small><i></i> AI assistant</small></span></div>
        <div class="boa-actions"><button type="button" class="boa-minimize" aria-label="Minimize chat">−</button><button type="button" class="boa-close" aria-label="Close chat">×</button></div>
      </header>
      <div class="boa-messages" role="log" aria-live="polite">
        <div class="boa-message boa-bot">Hello! I'm BloodOra AI. How can I help you today?</div>
      </div>
      <div class="boa-status" aria-live="polite"></div>
      <form class="boa-form">
        <label class="boa-sr-only" for="boa-input">Your message</label>
        <textarea id="boa-input" rows="1" maxlength="2000" placeholder="Ask me anything..." required></textarea>
        <button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7.2 18-3.7-7.1L3 10.2 21 3Z"/><path d="m10.1 13.9 4.2-4.2"/></svg></button>
      </form>
      <p class="boa-note">For emergencies, contact a hospital directly. AI responses may need verification.</p>
    </section>`;
  document.body.append(root);

  const panel = root.querySelector('.boa-panel');
  const launcher = root.querySelector('.boa-launcher');
  const close = root.querySelector('.boa-close');
  const minimize = root.querySelector('.boa-minimize');
  const form = root.querySelector('.boa-form');
  const input = root.querySelector('#boa-input');
  const messages = root.querySelector('.boa-messages');
  const status = root.querySelector('.boa-status');
  const send = form.querySelector('button');

  function setOpen(open) {
    panel.classList.toggle('boa-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    launcher.setAttribute('aria-expanded', String(open));
    launcher.setAttribute('aria-label', open ? 'Close BloodOra AI chat' : 'Open BloodOra AI chat');
    launcher.classList.toggle('boa-hidden', open);
    if (open) input.focus();
  }
  launcher.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  minimize.addEventListener('click', () => setOpen(false));

  function addMessage(text, type) {
    const item = document.createElement('div');
    item.className = 'boa-message ' + (type === 'user' ? 'boa-user' : 'boa-bot');
    item.textContent = text;
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
    return item;
  }

  function needsLocation(message) {
    return /\b(near me|nearby|nearest|around me)\b/i.test(message);
  }

  function getLocation() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 }
      );
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;

    busy = true;
    input.value = '';
    input.disabled = true;
    send.disabled = true;
    addMessage(message, 'user');
    status.textContent = needsLocation(message) ? 'Requesting location permission if needed…' : 'Thinking…';

    try {
      const location = needsLocation(message) ? await getLocation() : null;
      status.textContent = 'Connecting to BloodOra AI…';
      const response = await fetch(API_BASE + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: history.slice(-10),
          ...(location || {})
        })
      });

      let data;
      try { data = await response.json(); }
      catch { throw new Error('The AI server returned an unreadable response. Please try again.'); }

      if (!response.ok) {
        const detail = typeof data.detail === 'string' ? data.detail : 'The AI service is temporarily unavailable.';
        throw new Error(detail);
      }

      const reply = data.reply || data.message || 'I could not generate a response. Please try again.';
      addMessage(reply, 'bot');
      history.push({ role: 'user', content: message }, { role: 'assistant', content: reply });
      if (history.length > 20) history.splice(0, history.length - 20);
      status.textContent = '';
    } catch (error) {
      addMessage(error.message || 'Could not connect to BloodOra AI. Please try again.', 'bot');
      status.textContent = 'Connection issue';
    } finally {
      busy = false;
      input.disabled = false;
      send.disabled = false;
      input.focus();
    }
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
})();