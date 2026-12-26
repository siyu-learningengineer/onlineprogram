/* Shared tawk.to connection with an accessible launcher in the page's language. */
window.Tawk_API = window.Tawk_API || {};
window.Tawk_LoadStart = new Date();
(function () {
  if (document.getElementById('tawk-widget-loader')) return;
  var api = window.Tawk_API;
  var ready = false;
  var chatRequested = false;
  var launcher = document.createElement('a');
  launcher.className = 'support-launcher';
  launcher.href = 'https://tawk.to/chat/6ab1db24f7bb3d3443bfeb23/1k33c01fl';
  launcher.target = '_blank';
  launcher.rel = 'noopener';
  launcher.setAttribute('aria-expanded', 'false');
  var EN = document.documentElement.lang === 'en';
  var words = EN ? {
    help: 'Help', chat: 'Chat with us', panel: 'Help', close: 'Close', hello: 'Hello! How can we help?',
    lead: 'Ask us about courses, languages or studying abroad.', start: 'Start chatting', leave: 'Leave your details (optional)',
    name: 'Name', method: 'How should we contact you?', email: 'Email', phone: 'Phone', phoneLong: 'Phone, with country code', wechat: 'WeChat', wechatLong: 'WeChat ID', whatsappLong: 'WhatsApp, with country code',
    note: 'By submitting, you allow our team to contact you using these details.', submit: 'Submit',
    wait: 'Connecting. Please try again shortly.', missing: 'Enter your name and one contact detail.', sending: 'Sending…',
    failed: 'Could not submit. Please retry or start a chat.', sent: 'Submitted. Our team can contact you using your chosen method.'
  } : {
    help: '在线咨询', chat: '在线咨询', panel: '在线帮助', close: '关闭', hello: '你好，需要帮助吗？',
    lead: '课程、语言学习或留学问题，都可以在这里咨询。', start: '开始咨询', leave: '留下联系方式（可选）',
    name: '姓名', method: '联系方式（任选一种）', email: '邮箱', phone: '电话', phoneLong: '电话（含国家区号）', wechat: '微信', wechatLong: '微信号', whatsappLong: 'WhatsApp（含国家区号）',
    note: '提交后，客服可通过所选方式联系你。', submit: '提交',
    wait: '客服正在连接，请稍后重试。', missing: '请填写姓名和一种联系方式。', sending: '正在提交…',
    failed: '未能提交，请重试或直接在线咨询。', sent: '已提交，我们会通过所选方式联系你。'
  };
  launcher.innerHTML = '<span class="support-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="M26 21a11 11 0 1 0-18 3L4 29l9-3a11 11 0 0 0 13-5Z"/><path d="M10 13h12M10 18h8"/></svg></span><strong>' + words.chat + '</strong><span class="support-unread" hidden aria-hidden="true">•</span>';
  // One labelled landmark holds the button and its panel.
  var help = document.createElement('aside');
  help.setAttribute('aria-label', words.help);
  document.body.appendChild(help);
  help.appendChild(launcher);
  var panel = document.createElement('section');
  panel.className = 'chat-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', words.panel);
  panel.innerHTML = `<button type="button" class="support-close" aria-label="${words.close}">×</button>
    <h2>${words.hello}</h2>
    <p>${words.lead}</p>
    <button type="button" class="support-chat">${words.start}</button>
    <details><summary>${words.leave}</summary>
      <form>
        <label>${words.name}<input name="customer" required maxlength="100" autocomplete="name"></label>
        <label>${words.method}<select name="method"><option value="email">${words.email}</option><option value="telephone">${words.phone}</option><option value="wechat">${words.wechat}</option><option value="whatsapp">WhatsApp</option></select></label>
        <label class="support-value-label">${words.email}<input name="contact" type="email" required maxlength="200" autocomplete="email"></label>
        <p class="support-note">${words.note}</p>
        <button type="submit">${words.submit}</button>
        <p class="support-feedback" role="status"></p>
      </form>
    </details>`;
  help.appendChild(panel);
  var introTimer;
  var seenKey = 'onlineprogram-support-introduced';
  function markSeen() { try { localStorage.setItem(seenKey, '1'); } catch (_) {} }
  function showPanel() { clearTimeout(introTimer); markSeen(); panel.hidden = false; launcher.setAttribute('aria-expanded', 'true'); }
  function closePanel() { clearTimeout(introTimer); if (panel.contains(document.activeElement)) launcher.focus(); panel.hidden = true; launcher.setAttribute('aria-expanded', 'false'); }
  launcher.addEventListener('click', function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (panel.hidden) showPanel(); else closePanel();
  });
  panel.querySelector('.support-close').addEventListener('click', closePanel);
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !panel.hidden) { closePanel(); launcher.focus(); } });
  panel.querySelector('.support-chat').addEventListener('click', function () {
    closePanel();
    if (!ready) { window.open(launcher.href, '_blank', 'noopener'); return; }
    chatRequested = true;
    api.showWidget(); api.maximize();
  });
  var form = panel.querySelector('form');
  var method = form.elements.method;
  var contact = form.elements.contact;
  method.addEventListener('change', function () {
    var labels = {email: words.email, telephone: words.phoneLong, wechat: words.wechatLong, whatsapp: words.whatsappLong};
    panel.querySelector('.support-value-label').firstChild.textContent = labels[method.value];
    contact.type = method.value === 'email' ? 'email' : method.value === 'wechat' ? 'text' : 'tel';
    contact.autocomplete = method.value === 'email' ? 'email' : method.value === 'wechat' ? 'off' : 'tel';
    contact.value = '';
  });
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var feedback = panel.querySelector('.support-feedback');
    if (!ready) { feedback.textContent = words.wait; return; }
    var name = form.elements.customer.value.trim();
    var value = contact.value.trim();
    if (!name || !value) { feedback.textContent = words.missing; return; }
    var submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    feedback.textContent = words.sending;
    api.setAttributes({'contact-name':name, 'contact-method':method.value, 'contact-detail':value}, function (error) {
      submit.disabled = false;
      feedback.textContent = error ? words.failed : words.sent;
      if (!error) { form.elements.customer.value = ''; contact.value = ''; }
    });
  });
  // Persist only the introduction flag, never contact details, in this browser.
  try { if (!localStorage.getItem(seenKey)) { markSeen(); introTimer = setTimeout(showPanel, 1800); } } catch (_) { /* No automatic prompt if persistence is unavailable. */ }
  api.onLoad = function () { ready = true; api.hideWidget(); };
  api.onChatMaximized = function () {
    if (!chatRequested) { api.minimize(); api.hideWidget(); return; }
    closePanel(); launcher.hidden = true; launcher.querySelector('.support-unread').hidden = true;
  };
  api.onChatMinimized = function () { chatRequested = false; api.hideWidget(); launcher.hidden = false; };
  api.onChatHidden = function () { launcher.hidden = false; };
  api.onChatMessageAgent = function () { if (!launcher.hidden) launcher.querySelector('.support-unread').hidden = false; };
  var script = document.createElement('script');
  script.id = 'tawk-widget-loader';
  script.async = true;
  script.src = 'https://embed.tawk.to/6ab1db24f7bb3d3443bfeb23/1k33c01fl';
  script.charset = 'UTF-8';
  script.setAttribute('crossorigin', '*');
  document.head.appendChild(script);
})();
