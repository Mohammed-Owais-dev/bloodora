(() => {
  if (document.getElementById('bloodora-ai-widget')) return;

  const API_BASE = 'https://bloodora-ai.onrender.com';
  const history = [];
  let busy = false;

  const root = document.createElement('div');
  root.id = 'bloodora-ai-widget';
  root.innerHTML = `
    <button class="boa-launcher" type="button" aria-label="Open BloodOra AI chat" aria-expanded="false">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9a4 4 0 0 1 8 0v1h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h1V9Z"/><path d="M12 3V2M9 14h.01M15 14h.01M9 17h6"/></svg>
    </button>
    <section class="boa-panel" aria-label="BloodOra AI chat" aria-hidden="true">
      <header class="boa-header">
        <div class="boa-brand"><span class="boa-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8S5.5 10 5.5 14.2a6.5 6.5 0 0 0 13 0C18.5 10 12 2.8 12 2.8Z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.8 2.8"/></svg></span><span><strong>BloodOra AI</strong></span></div>
        <div class="boa-actions"><button type="button" class="boa-maximize" aria-label="Open full-page chat" title="Open full-page chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/></svg></button><button type="button" class="boa-minimize" aria-label="Minimize chat">−</button><button type="button" class="boa-close" aria-label="Close chat">×</button></div>
      </header>
      <div class="boa-messages" role="log" aria-live="polite">
        <section class="boa-welcome">
          <div class="boa-welcome-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 5C20 14 10 22 10 31a14 14 0 0 0 28 0C38 22 28 14 24 5Z"/><path d="M18 31a6 6 0 0 0 6 6"/></svg></div>
          <span class="boa-eyebrow">BLOODORA AI • HERE TO HELP</span>
          <h1>How can I help you today?</h1>
          <p>Ask about blood donation, blood groups, or finding blood banks near you.</p>
          <div class="boa-suggestions">
            <button type="button" data-prompt="How can I find blood banks near me?">Find nearby blood banks <span>↗</span></button>
            <button type="button" data-prompt="What should I know before donating blood?">Before donating blood <span>↗</span></button>
            <button type="button" data-prompt="Explain the different blood groups.">Learn about blood groups <span>↗</span></button>
          </div>
        </section>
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
  const maximize = root.querySelector('.boa-maximize');
  const fullPage = new URLSearchParams(window.location.search).get('full') === '1';
  if (fullPage) { root.classList.add('boa-full-page'); panel.classList.add('boa-open'); panel.setAttribute('aria-hidden', 'false'); launcher.classList.add('boa-hidden'); }
  maximize.addEventListener('click', () => { window.location.href = (window.location.pathname.includes('/pages/') ? 'ai-chat.html?full=1' : 'pages/ai-chat.html?full=1'); });
  const form = root.querySelector('.boa-form');
  const input = root.querySelector('#boa-input');
  const messages = root.querySelector('.boa-messages');
  const status = root.querySelector('.boa-status');
  const send = form.querySelector('button');
  const welcome = root.querySelector('.boa-welcome');
  root.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
    input.value = button.dataset.prompt;
    form.requestSubmit();
  }));

  function setOpen(open) {
    panel.classList.toggle('boa-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    launcher.setAttribute('aria-expanded', String(open));
    launcher.setAttribute('aria-label', open ? 'Close BloodOra AI chat' : 'Open BloodOra AI chat');
    launcher.classList.toggle('boa-hidden', open);
    if (open) input.focus();
  }
  launcher.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => fullPage ? window.location.assign('../index.html') : setOpen(false));
  minimize.addEventListener('click', () => fullPage ? window.location.assign('../index.html') : setOpen(false));

  function normalizeMarkdown(markdown) {
    return String(markdown ?? '')
      .replace(/&#x0*a;|&#10;|&#13;/gi, '\n')
      .replace(/&#x0*d;/gi, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\\([*_#\x60])/g, '$1')
      .replace(/^\s*\*{3,}(?=\S)/gm, '**')
      .replace(/(?<=\S)\*{3,}\s*$/gm, '**')
      .replace(/\r\n?/g, '\n');
  }

  function appendInlineMarkdown(parent, text) {
    const pattern = /(\*\*[^*]+?\*\*|__[^_]+?__|(?<!\*)\*[^*\n]+?\*(?!\*)|(?<!_)_[^_\n]+?_(?!_)|\x60[^\x60\n]+\x60)/g;
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      parent.append(document.createTextNode(text.slice(last, match.index)));
      const token = match[0];
      const isBold = token.startsWith('**') || token.startsWith('__');
      const isCode = token.startsWith('\x60');
      const markerLength = isBold ? 2 : 1;
      const content = token.slice(markerLength, -markerLength);
      const element = document.createElement(isBold ? 'strong' : isCode ? 'code' : 'em');
      element.textContent = content;
      parent.append(element);
      last = match.index + token.length;
    }
    parent.append(document.createTextNode(text.slice(last)));
  }

  function renderMarkdown(container, markdown) {
    const lines = normalizeMarkdown(markdown).split('\n');
    let paragraph = [];
    let list = null;

    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement('p');
      appendInlineMarkdown(p, paragraph.join(' '));
      container.append(p);
      paragraph = [];
    };

    const closeList = () => {
      if (!list) return;
      container.append(list);
      list = null;
    };

    for (const line of lines) {
      const value = line.trim();
      if (!value) {
        flushParagraph();
        closeList();
        continue;
      }

      const heading = value.match(/^(#{1,3})\s+(.+)$/);
      const bullet = value.match(/^[-*+]\s+(.+)$/);
      const numbered = value.match(/^\d+[.)]\s+(.+)$/);

      if (heading) {
        flushParagraph();
        closeList();
        const element = document.createElement(heading[1].length === 1 ? 'h3' : 'h4');
        appendInlineMarkdown(element, heading[2]);
        container.append(element);
      } else if (bullet || numbered) {
        flushParagraph();
        const tag = bullet ? 'ul' : 'ol';
        if (!list || list.tagName.toLowerCase() !== tag) {
          closeList();
          list = document.createElement(tag);
        }
        const li = document.createElement('li');
        appendInlineMarkdown(li, (bullet || numbered)[1]);
        list.append(li);
      } else {
        closeList();
        paragraph.push(value);
      }
    }

    flushParagraph();
    closeList();
  }
  function addMessage(text, type) {
    const item = document.createElement('div');
    item.className = 'boa-message ' + (type === 'user' ? 'boa-user' : 'boa-bot');
    if (type === 'bot') renderMarkdown(item, text);
    else item.textContent = text;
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
    welcome?.remove();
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