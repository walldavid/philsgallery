// Contact form. GitHub Pages can't receive form posts, so messages go to a form
// service (SITE_CONFIG.contactEndpoint, e.g. Formspree). Until that is set, the form
// falls back to opening the visitor's email app addressed to SITE_CONFIG.contactEmail.
(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;
  const cfg = window.SITE_CONFIG || {};
  const msg = document.getElementById('c-msg');
  const sendBtn = document.getElementById('c-send');
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function say(text, kind) {
    msg.textContent = text;
    msg.className = `form-msg ${kind || ''}`;
  }

  function validate() {
    let firstBad = null;
    const checks = [
      ['c-name', (v) => v.trim().length > 0],
      ['c-email', (v) => EMAIL_RE.test(v.trim())],
      ['c-message', (v) => v.trim().length > 0],
    ];
    checks.forEach(([id, ok]) => {
      const input = document.getElementById(id);
      const good = ok(input.value);
      input.setAttribute('aria-invalid', String(!good));
      if (!good && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  form.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') e.target.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) return say('Please fill in your name, a valid email and a message.', 'err');

    // form.elements, not form.name etc. (form.name is the form's own name attribute)
    const f = form.elements;
    const data = {
      name: f.namedItem('name').value.trim(),
      email: f.namedItem('email').value.trim(),
      topic: f.namedItem('topic').value,
      message: f.namedItem('message').value.trim(),
    };
    data._subject = `Website enquiry: ${data.topic}`;

    // Honeypot filled → almost certainly a bot. Pretend success, send nothing.
    if (f.namedItem('_gotcha').value) {
      form.reset();
      return say('Thanks — your message has been sent.', 'ok');
    }

    if (cfg.contactEndpoint) {
      sendBtn.disabled = true;
      say('Sending…');
      try {
        const res = await fetch(cfg.contactEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        form.reset();
        say(`Thanks, ${data.name.split(' ')[0]} — your message has been sent. Phil will be in touch soon.`, 'ok');
      } catch (err) {
        console.error(err);
        say(cfg.contactEmail
          ? `Sorry, the message couldn't be sent. Please try again, or email ${cfg.contactEmail}.`
          : "Sorry, the message couldn't be sent. Please try again in a little while.", 'err');
      } finally {
        sendBtn.disabled = false;
      }
      return;
    }

    if (cfg.contactEmail) {
      const body = `${data.message}\n\n— ${data.name} (${data.email})`;
      window.location.href = `mailto:${cfg.contactEmail}?subject=${encodeURIComponent(data._subject)}&body=${encodeURIComponent(body)}`;
      say('Your email app should open with the message ready to send.', 'ok');
      return;
    }

    say("The contact form isn't set up yet. Please check back soon.", 'err');
  });
})();
