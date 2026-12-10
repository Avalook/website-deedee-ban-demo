import { buildComment, fetchApprovedComments, isProductionHost, sendRow, SUPABASE } from '../lib/integrations.mjs';

const MESSAGES = {
  vi: {
    demo: 'Bình luận đang tắt trên bản demo. Khi website chạy trên deedeestudio.net, bình luận sẽ được gửi và chờ DeeDee duyệt.',
    required: 'Vui lòng nhập tên và nội dung bình luận.',
    sent: 'Cảm ơn bạn! Bình luận sẽ hiện sau khi được DeeDee duyệt.',
    failed: 'Không gửi được bình luận. Vui lòng thử lại sau.',
    none: 'Chưa có bình luận.',
  },
  en: {
    demo: 'Comments are switched off on the demo. On deedeestudio.net they are sent and wait for DeeDee to approve them.',
    required: 'Please enter your name and a comment.',
    sent: 'Thank you! Your comment will appear after DeeDee approves it.',
    failed: 'Could not send your comment. Please try again later.',
    none: 'No comments yet.',
  },
};

for (const root of document.querySelectorAll('[data-comments]')) {
  const lang = root.dataset.lang === 'en' ? 'en' : 'vi';
  const text = MESSAGES[lang];
  const list = root.querySelector('[data-comment-list]');
  const form = root.querySelector('[data-comment-form]');
  const notice = root.querySelector('[data-comment-notice]');
  const say = (message, kind = '') => { notice.textContent = message; notice.dataset.kind = kind; notice.hidden = false; };

  if (isProductionHost(location.hostname)) {
    fetchApprovedComments(root.dataset.postPath, location.hostname).then((rows) => {
      if (!rows.length) return;
      list.replaceChildren(...rows.map((row) => {
        const item = document.createElement('div');
        const who = document.createElement('strong');
        who.textContent = row.author_name;
        const body = document.createElement('p');
        body.textContent = row.body;
        item.append(who, body);
        return item;
      }));
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isProductionHost(location.hostname)) { say(text.demo); return; }
    const data = new FormData(form);
    if (data.get('website')) { say(text.sent, 'ok'); return; }
    const name = String(data.get('name') ?? '').trim();
    const body = String(data.get('body') ?? '').trim();
    if (!name || !body) { say(text.required, 'error'); return; }
    try {
      await sendRow(SUPABASE.commentsTable, buildComment({ name, body, pagePath: root.dataset.postPath, language: lang }), location.hostname);
      form.reset();
      say(text.sent, 'ok');
    } catch {
      say(text.failed, 'error');
    }
  });
}
