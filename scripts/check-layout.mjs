/** Runs as part of page.evaluate, so all dependencies are browser globals. */
export async function inspectLayout() {
  const issues = [];
  const viewport = document.documentElement.clientWidth;
  const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  if (scrollWidth > viewport + 1) issues.push(`tràn ngang ${scrollWidth - viewport}px`);

  const images = [...document.images].filter((image) => image.getClientRects().length && (image.currentSrc || image.getAttribute('src') || image.srcset));
  await Promise.race([
    Promise.all(images.map((image) => {
      image.loading = 'eager';
      return image.decode().catch(() => {});
    })),
    new Promise((ready) => setTimeout(ready, 3500)),
  ]);
  for (const image of images) {
    if (!image.complete || image.naturalWidth === 0) issues.push(`ảnh lỗi ${image.currentSrc || image.getAttribute('src')}`);
    if (!image.hasAttribute('alt')) issues.push(`ảnh thiếu thuộc tính alt ${image.getAttribute('src')}`);
  }

  const range = document.createRange();
  const textRects = [];
  const container = document.body;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent;
    const parent = node.parentElement;
    if (!text.trim() || !parent || parent.closest('script, style, template, noscript, svg')) continue;
    if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const label = text.trim().replace(/\s+/g, ' ').slice(0, 70);
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter((rect) => rect.height > 1 && rect.width > 1);
    if (boxes.length === 0) continue;
    for (let ancestor = parent; ancestor && ancestor !== container; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.display === 'inline' || style.display === 'contents') continue;
      const clipX = /^(?:hidden|clip)$/.test(style.overflowX);
      const clipY = /^(?:hidden|clip)$/.test(style.overflowY);
      if (!clipX && !clipY) continue;
      const clip = ancestor.getBoundingClientRect();
      if (clip.width <= 2 && clip.height <= 2) break; // Screen-reader labels.
      if (boxes.some((rect) => (
        (clipX && (rect.left < clip.left - 3 || rect.right > clip.right + 3))
        || (clipY && (rect.top < clip.top - 4 || rect.bottom > clip.bottom + 4))
      ))) {
        issues.push(`chữ bị cắt “${label}”`);
        break;
      }
    }
    const heading = parent.closest('h1,h2,h3,h4,h5,h6');
    if (heading && heading.getClientRects().length) {
      for (const match of text.matchAll(/[\p{L}\p{M}\p{N}]{2,}/gu)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        if ([...range.getClientRects()].filter((rect) => rect.width > 1).length > 1) {
          issues.push(`tiêu đề ngắt giữa từ “${match[0]}”`);
        }
      }
    }
    for (const rect of boxes) textRects.push({ rect, node, label });
  }

  textRects.sort((a, b) => a.rect.top - b.rect.top);
  for (const [index, first] of textRects.entries()) {
    for (let next = index + 1; next < textRects.length && textRects[next].rect.top < first.rect.bottom - 4; next++) {
      const second = textRects[next];
      if (first.node === second.node) continue;
      const width = Math.min(first.rect.right, second.rect.right) - Math.max(first.rect.left, second.rect.left);
      const height = Math.min(first.rect.bottom, second.rect.bottom) - Math.max(first.rect.top, second.rect.top);
      if (width > 4 && height > 0.6 * Math.min(first.rect.height, second.rect.height)) {
        issues.push(`chữ chồng nhau “${first.label}” và “${second.label}”`);
      }
    }
  }
  return [...new Set(issues)];
}
