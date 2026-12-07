export async function measureTvPhotoContrast(page) {
  const cards = await page.locator('.arcd-tv-grid article').filter({ has: page.locator('img') }).all();
  const results = [];
  for (const card of cards) {
    await card.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    results.push(...await measureVisibleCard(page, card));
  }
  return results;
}

async function measureVisibleCard(page, card) {
  const targets = await card.evaluate(root => {
    const selected = [...root.querySelectorAll(':is(p,h2,span,b,strong,dt,dd)')];
    return selected.flatMap(node => {
      const range = document.createRange();
      const text = [...node.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
      if (!text) return [];
      range.selectNode(text);
      const rect = range.getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      const left = Math.max(rect.left, bounds.left, 0);
      const top = Math.max(rect.top, bounds.top, 0);
      const right = Math.min(rect.right, bounds.right, innerWidth);
      const bottom = Math.min(rect.bottom, bounds.bottom, innerHeight);
      if (right <= left || bottom <= top) return [];
      // O cabeçalho fixo e a barra inferior podem cobrir partes do cartão.
      // Use apenas caixas de texto que estejam completamente expostas.
      const probes = [[left + 1, top + 1], [right - 1, bottom - 1]];
      if (!probes.every(([x, y]) => node.contains(document.elementFromPoint(x, y)))) return [];
      const style = getComputedStyle(node);
      const article = node.closest('article');
      const photo = article.querySelector('img')?.getAttribute('src') || '';
      if (!photo) return [];
      const channel = style.color.match(/[\d.]+/g).map(Number);
      const size = parseFloat(style.fontSize);
      const threshold = size >= 24 || (size >= 18.67 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
      return [{
        content: text.textContent.trim(), photo, channel, threshold,
        left: Math.ceil(left), right: Math.floor(right),
        top: Math.ceil(top), bottom: Math.floor(bottom),
      }];
    });
  });
  const hiddenText = await page.addStyleTag({
    content: '.arcd-tv-grid article :is(p,h2,span,b,strong,dt,dd){-webkit-text-fill-color:transparent!important;text-shadow:none!important}',
  });
  let image;
  try {
    image = await page.screenshot({ scale: 'css', animations: 'disabled', timeout: 10000 });
  } finally {
    await hiddenText.evaluate(node => node.remove());
  }
  return page.evaluate(async ({ pixels, targets }) => {
    const bitmap = new Image();
    bitmap.src = `data:image/png;base64,${pixels}`;
    await bitmap.decode();
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    const linearize = channel => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    const luminance = ([r, g, b]) => 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
    return targets.filter(target => target.right <= bitmap.width && target.bottom <= bitmap.height &&
      target.right > target.left && target.bottom > target.top)
      .map(({ content, photo, channel, threshold, left, top, right, bottom }) => {
        const background = ctx.getImageData(left, top, right - left, bottom - top).data;
        const alpha = channel[3] ?? 1;
        let minimum = Infinity;
        for (let index = 0; index < background.length; index += 4) {
          const backdrop = [background[index], background[index + 1], background[index + 2]];
          const foreground = backdrop.map((value, offset) => alpha * channel[offset] + (1 - alpha) * value);
          const first = luminance(foreground);
          const second = luminance(backdrop);
          minimum = Math.min(minimum, (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05));
        }
        return { content, photo, threshold, minimum: Number(minimum.toFixed(2)), pass: minimum >= threshold };
      });
  }, { pixels: image.toString('base64'), targets });
}
