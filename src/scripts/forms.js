import { buildSubmission, isProductionHost, sendRow, SUPABASE } from '../lib/integrations.mjs';

const MESSAGES = {
  vi: {
    required: 'Vui lòng điền thông tin này.',
    email: 'Email không hợp lệ.',
    phone: 'Số điện thoại không hợp lệ.',
    url: 'Đường dẫn không hợp lệ.',
    demo: 'Biểu mẫu đang tắt trên bản demo: thông tin bạn nhập không được gửi đi đâu cả. Khi website chạy trên deedeestudio.net, biểu mẫu sẽ gửi đến DeeDee team.',
    sent: 'Cảm ơn bạn! DeeDee đã nhận được thông tin và sẽ liên hệ sớm.',
    failed: 'Không gửi được. Vui lòng thử lại sau hoặc email contact@deedeestudio.net.',
    wait: 'Bạn vừa gửi xong, vui lòng đợi vài giây.',
  },
  en: {
    required: 'This field is required.',
    email: 'Enter a valid email address.',
    phone: 'Enter a valid phone number.',
    url: 'Enter a valid link.',
    demo: 'Forms are switched off on the demo: nothing you type is sent anywhere. On deedeestudio.net the form sends to the DeeDee team.',
    sent: 'Thank you! DeeDee has received your message and will get back to you soon.',
    failed: 'Could not send. Please try again later or email contact@deedeestudio.net.',
    wait: 'You just sent a message, please wait a few seconds.',
  },
};

function problem(field, value, text) {
  if (!value) return field.required ? text.required : '';
  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return text.email;
  if (field.type === 'tel' && !/^[+()\d\s.-]{6,}$/.test(value)) return text.phone;
  if (field.type === 'url' && !/^(https?:\/\/)?[^\s.]+\.[^\s]+$/.test(value)) return text.url;
  return '';
}

for (const form of document.querySelectorAll('[data-contact-form]')) {
  const lang = form.dataset.lang === 'en' ? 'en' : 'vi';
  const text = MESSAGES[lang];
  const notice = form.querySelector('[data-form-notice]');
  const say = (message, kind = '') => { notice.textContent = message; notice.dataset.kind = kind; notice.hidden = false; };
  const controls = [...form.querySelectorAll('input[name], select[name], textarea[name]')].filter((el) => el.name !== 'company_site');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    let firstBad = null;
    const fields = controls.map((el) => ({
      key: el.name,
      label: el.dataset.label,
      value: el.value.trim(),
      type: el.type === 'select-one' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : el.type,
      required: el.required,
      el,
    }));
    for (const field of fields) {
      const message = problem(field, field.value, text);
      const slot = form.querySelector(`[data-error="${field.key}"]`);
      if (slot) slot.textContent = message;
      field.el.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (message && !firstBad) firstBad = field.el;
    }
    if (firstBad) { firstBad.focus(); return; }

    // The demo and every other host stop here. No request is made.
    if (!isProductionHost(location.hostname)) { say(text.demo); return; }
    if (form.elements.company_site?.value) { say(text.sent, 'ok'); return; }
    let last = 0;
    try { last = Number(localStorage.getItem('deedee-form-last')) || 0; } catch { /* storage unavailable */ }
    if (Date.now() - last < 15000) { say(text.wait, 'error'); return; }
    try {
      await sendRow(SUPABASE.formsTable, buildSubmission({
        formLabel: form.dataset.label,
        language: lang,
        pagePath: form.dataset.path,
        fields: fields.map(({ key, label, value }) => ({ key, label, value })),
      }), location.hostname);
      try { localStorage.setItem('deedee-form-last', String(Date.now())); } catch { /* storage unavailable */ }
      form.reset();
      say(text.sent, 'ok');
    } catch {
      say(text.failed, 'error');
    }
  });
}
