import { test, expect } from '@playwright/test';
import JSZip from 'jszip';
import AxeBuilder from '@axe-core/playwright';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';

const routes = [
  ['compressor', 'Compress Images, Without Losing Quality'], ['converter', 'Convert Images, Without Losing Quality'], ['cropper', 'Image Cropper'],
  ['resizer', 'Compress Images, Without Losing Quality'], ['editor', 'Studio Editor'], ['rotator', 'Rotator & Flipper'],
  ['filters', 'Image Filters'], ['watermark', 'Watermark Tool'], ['base64', 'Base64 Converter'],
  ['metadata', 'Metadata Viewer'], ['colorpicker', 'Color Picker'], ['rounded', 'Rounded Corners'],
  ['meme', 'Meme Generator'], ['bgremover', 'Background Remover'], ['splitter', 'Image Splitter'],
  ['merger', 'Image Merger'], ['social', 'Social Resizer'],
];

async function pngFile(page, width = 12, height = 8) {
  const data = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, Math.floor(width / 2), height);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { width, height });
  return { name: `fixture-${width}x${height}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

async function solidPngFile(page, width, height, color = '#445566') {
  const data = await page.evaluate(({ width, height, color }) => {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d'); context.fillStyle = color; context.fillRect(0, 0, width, height);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { width, height, color });
  return { name: `solid-${width}x${height}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

async function assertImageDownload(page, download, expectedMime = 'image/png') {
  const bytes = await downloadBuffer(download);
  return assertImageBuffer(page, bytes, expectedMime);
}

async function assertImageBuffer(page, bytes, expectedMime = 'image/png') {
  const b64 = bytes.toString('base64');
  const result = await page.evaluate(async ({ b64, expectedMime }) => {
    const img = new Image();
    img.src = `data:${expectedMime};base64,${b64}`;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight };
  }, { b64, expectedMime });
  expect(result.width).toBeGreaterThan(0);
  expect(result.height).toBeGreaterThan(0);
  return result;
}

async function captureDownload(page, button, browserName) {
  if (browserName === 'firefox') {
    await page.evaluate(() => {
      if (window.__pixelkitDownloadHooked) return;
      window.__pixelkitDownloadHooked = true;
      window.__pixelkitDownloadLog = [];
      const originalClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download) window.__pixelkitDownloadLog.push({ href: this.href, filename: this.download });
        // Firefox's headless Playwright channel does not emit a Download event for data URLs.
        if (this.download) return;
        return originalClick.call(this);
      };
    });
    await button.click();
    const record = await page.evaluate(() => window.__pixelkitDownloadLog.pop());
    expect(record, 'Firefox download anchor should contain the output file payload').toBeTruthy();
    return { filename: record.filename, bytes: Buffer.from(record.href.split(',').at(-1), 'base64') };
  }
  const event = page.waitForEvent('download');
  await button.click();
  const download = await event;
  return { filename: download.suggestedFilename(), bytes: await downloadBuffer(download) };
}

async function downloadBuffer(download) {
  const path = join(tmpdir(), `pixelkit-${randomUUID()}-${download.suggestedFilename()}`);
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        await download.saveAs(path);
        return await readFile(path);
      } catch (error) {
        if (attempt === 4 || !/EBUSY|EPERM/i.test(error.message)) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
      }
    }
    throw new Error('Download artifact could not be saved after retries.');
  } finally {
    await rm(path, { force: true }).catch(() => {});
  }
}

test('home, navigation, theme and responsive layouts', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [1920, 1366, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Your images/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.getByRole('button', { name: /Dark Emerald/ }).click();
  await expect(page.locator('.home-page')).toHaveClass(/theme-light/);
  await page.getByRole('button', { name: /All Tools 17/ }).click();
  await expect(page.getByPlaceholder('Search tools...')).toBeVisible();
  await page.getByPlaceholder('Search tools...').fill('metadata');
  await expect(page.getByRole('button', { name: /Metadata Viewer/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('all registered tool routes render their expected heading', async ({ page }) => {
  for (const [id, heading] of routes) {
    await page.goto(`/#${id}`);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Social Resizer', exact: true })).toBeVisible();
});

test('compressor converts and downloads decodable output', async ({ page }) => {
  await page.goto('/#compressor');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page, 12, 8));
  await expect(page.getByAltText('Preview')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  expect((await assertImageDownload(page, download, 'image/jpeg')).width).toBe(12);
});

test('each utility accepts a real PNG and produces a valid output where applicable', async ({ page }) => {
  for (const [id] of routes.filter(([id]) => !['compressor', 'converter', 'cropper', 'resizer', 'editor', 'metadata', 'base64', 'colorpicker', 'merger', 'splitter'].includes(id))) {
    await page.goto(`/#${id}`);
    if (id !== routes.filter(([key]) => !['compressor', 'converter', 'cropper', 'resizer', 'editor', 'metadata', 'base64', 'colorpicker', 'merger', 'splitter'].includes(key))[0][0]) await page.getByRole('button', { name: 'Choose another image' }).click();
    await page.locator('input[type=file]').setInputFiles(await pngFile(page, 12, 8));
    await expect(page.getByAltText(`${routes.find(([key]) => key === id)[1]} preview`)).toBeVisible();
    await page.getByRole('button', { name: 'Apply changes' }).click();
    await page.getByRole('button', { name: 'Download image' }).waitFor();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download image' }).click();
    const download = await downloadPromise;
    await assertImageDownload(page, download, ['rounded', 'bgremover'].includes(id) ? 'image/png' : 'image/jpeg');
  }
});

test('invalid file is rejected and metadata reports actual dimensions', async ({ page }) => {
  await page.goto('/#metadata');
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await expect(page.getByText('Please choose a valid image file.')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page, 20, 7));
  await expect(page.getByText(/20 .* 7 px/)).toBeVisible();
});

test('converter, cropper, resizer and editor export valid images with expected dimensions', async ({ page, browserName }) => {
  await page.goto('/#converter');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
  let captured = await captureDownload(page, page.getByRole('button', { name: 'Download', exact: true }), browserName);
  expect(captured.filename).toMatch(/\.webp$/);
  expect(await assertImageBuffer(page, captured.bytes, 'image/webp')).toMatchObject({ width: 12, height: 8 });

  await page.goto('/#cropper');
  if (await page.getByRole('button', { name: 'Change Image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Change Image' }).click();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  await page.getByRole('button', { name: '1:1', exact: true }).first().click();
  captured = await captureDownload(page, page.getByRole('button', { name: 'Crop & Download' }), browserName);
  expect(await assertImageBuffer(page, captured.bytes)).toMatchObject({ width: 8, height: 8 });

  await page.goto('/#resizer');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  await page.getByText('Resize (Optional)').locator('..').getByRole('button').click();
  await page.locator('input[type=number]').nth(0).fill('6');
  await page.locator('input[type=number]').nth(1).fill('5');
  await page.getByRole('button', { name: 'Compress Now' }).click();
  await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
  captured = await captureDownload(page, page.getByRole('button', { name: 'Download', exact: true }), browserName);
  expect(await assertImageBuffer(page, captured.bytes, 'image/jpeg')).toMatchObject({ width: 6, height: 4 });
  await page.getByRole('button', { name: 'Percentage', exact: true }).click();
  await page.getByLabel('Resize percentage').evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '50');
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.getByText('Scale: 50%')).toBeVisible();
  await page.getByLabel('Resize percentage').evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '200');
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Compress Now' }).click();
  await expect.poll(() => page.getByAltText('Compressed').evaluate((image) => image.naturalWidth)).toBe(24);
  captured = await captureDownload(page, page.getByRole('button', { name: 'Download', exact: true }), browserName);
  expect(await assertImageBuffer(page, captured.bytes, 'image/jpeg')).toMatchObject({ width: 24, height: 16 });

  await page.goto('/#editor');
  if (await page.getByRole('button', { name: 'Change Image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Change Image' }).click();
  await page.locator('input[type=file]').last().setInputFiles(await pngFile(page));
  captured = await captureDownload(page, page.getByRole('button', { name: 'Export PNG' }), browserName);
  expect(await assertImageBuffer(page, captured.bytes)).toMatchObject({ width: 12, height: 8 });
});

test('Base64, color picker, splitter and merger perform real data operations', async ({ page }) => {
  await page.goto('/#base64');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  await page.getByRole('button', { name: 'Encode image' }).click();
  const dataUrl = await page.locator('textarea').inputValue();
  expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  expect(Buffer.from(dataUrl.split(',')[1], 'base64').subarray(1, 4).toString()).toBe('PNG');

  await page.goto('/#colorpicker');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  const preview = page.getByAltText('Color Picker preview');
  const bounds = await preview.boundingBox();
  await page.mouse.click(bounds.x + bounds.width * 0.2, bounds.y + bounds.height / 2);
  await expect(page.getByRole('button', { name: /#ff0000/i })).toBeVisible();

  await page.goto('/#splitter');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  const zipPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Split & download ZIP' }).click();
  const zipDownload = await zipPromise;
  const zip = await JSZip.loadAsync(await downloadBuffer(zipDownload));
  expect(Object.keys(zip.files).filter((name) => name.endsWith('.png'))).toHaveLength(4);

  await page.goto('/#merger');
  const files = [await pngFile(page, 12, 8), await pngFile(page, 5, 10)];
  await page.locator('input[type=file][multiple]').first().setInputFiles(files);
  await page.getByLabel('Merge image gap').evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '10');
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Merge images' }).click();
  await page.getByRole('button', { name: 'Download image' }).waitFor();
  const mergedDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image' }).click();
  expect(await assertImageDownload(page, await mergedDownload)).toMatchObject({ width: 27, height: 10 });
});

test('large uploads are rejected and tool layouts have no horizontal overflow', async ({ page }) => {
  await page.goto('/#metadata');
  await page.locator('input[type=file]').setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(40 * 1024 * 1024 + 1) });
  await expect(page.getByText(/smaller than 40 MB/)).toBeVisible();
  for (const width of [1920, 1366, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#compressor');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `tool overflow at ${width}px`).toBe(false);
  }
});

test('drag and drop uploads and transparent PNG export preserve image data', async ({ page }) => {
  await page.goto('/#compressor');
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 12; canvas.height = 8;
    const context = canvas.getContext('2d'); context.fillStyle = '#ff0000'; context.fillRect(0, 0, 6, 8);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.getByText('Drop your images here').locator('..').evaluate((node, payload) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))], 'dropped.png', { type: 'image/png' }));
    node.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    node.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, data);
  await expect(page.getByAltText('Preview')).toBeVisible();
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  await page.getByRole('button', { name: 'Compress Now' }).click();
  await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const imageData = (await downloadBuffer(download)).toString('base64');
  const alpha = await page.evaluate(async (b64) => {
    const image = new Image(); image.src = `data:image/png;base64,${b64}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    return context.getImageData(image.naturalWidth - 1, image.naturalHeight - 1, 1, 1).data[3];
  }, imageData);
  expect(alpha).toBe(0);
});

test('filter, flip and social presets change the actual exported pixels and dimensions', async ({ page }) => {
  await page.goto('/#filters');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page));
  await page.getByLabel('Filter preset').selectOption('grayscale');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await page.getByRole('button', { name: 'Download image' }).waitFor();
  let downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image' }).click();
  const grayscale = (await downloadBuffer(await downloadPromise)).toString('base64');
  const channels = await page.evaluate(async (b64) => {
    const image = new Image(); image.src = `data:image/jpeg;base64,${b64}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return [...context.getImageData(2, 4, 1, 1).data].slice(0, 3);
  }, grayscale);
  expect(Math.max(...channels) - Math.min(...channels)).toBeLessThan(5);

  await page.goto('/#rotator');
  await page.getByRole('button', { name: 'Flip horizontal' }).click();
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await page.getByRole('button', { name: 'Download image' }).waitFor();
  downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image' }).click();
  const flipped = (await downloadBuffer(await downloadPromise)).toString('base64');
  const flippedPixel = await page.evaluate(async (b64) => {
    const image = new Image(); image.src = `data:image/jpeg;base64,${b64}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0); return [...context.getImageData(2, 4, 1, 1).data].slice(0, 3);
  }, flipped);
  expect(flippedPixel[0]).toBeGreaterThan(240);
  expect(flippedPixel[1]).toBeGreaterThan(240);

  await page.goto('/#social');
  await page.getByLabel('Post preset').selectOption('youtube');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await page.getByRole('button', { name: 'Download image' }).waitFor();
  downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download image' }).click();
  expect(await assertImageDownload(page, await downloadPromise, 'image/jpeg')).toMatchObject({ width: 1280, height: 720 });
});

test('JPG, PNG, WebP, GIF, BMP, SVG and AVIF uploads preview and convert to valid WebP', async ({ page, browserName }) => {
  const encoded = async (mime) => page.evaluate((type) => {
    const canvas = document.createElement('canvas'); canvas.width = 8; canvas.height = 6;
    const context = canvas.getContext('2d'); context.fillStyle = '#1637d8'; context.fillRect(0, 0, 8, 6);
    return canvas.toDataURL(type);
  }, mime);
  const fromData = (name, type, data) => ({ name, mimeType: type, buffer: Buffer.from(data.split(',')[1], 'base64') });
  const bmp = Buffer.alloc(62);
  bmp.write('BM'); bmp.writeUInt32LE(62, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(2, 18); bmp.writeInt32LE(1, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28); bmp.writeUInt32LE(8, 34);
  bmp.set([0, 0, 255, 0, 255, 0, 0, 0], 54);
  const fixtures = [
    fromData('source.jpg', 'image/jpeg', await encoded('image/jpeg')),
    await pngFile(page, 8, 6),
    fromData('source.webp', 'image/webp', await encoded('image/webp')),
    { name: 'still.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64') },
    { name: 'bitmap.bmp', mimeType: 'image/bmp', buffer: bmp },
    { name: 'safe.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="6" onload="window.__svgExecuted=true"><rect width="8" height="6" fill="#1637d8"/><script>window.__svgExecuted=true</script></svg>') },
    { name: 'avif-sample.avif', mimeType: 'image/avif', buffer: await readFile(new URL('./fixtures/avif-sample.avif', import.meta.url)) },
  ];
  await page.goto('/#metadata');
  for (const fixture of fixtures) {
    if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
    await page.locator('input[type=file]').setInputFiles(fixture);
    await expect(page.getByText(fixture.mimeType, { exact: true })).toBeVisible();
    if (fixture.name.endsWith('.svg')) expect(await page.evaluate(() => window.__svgExecuted)).toBeUndefined();
    await page.goto('/#converter');
    const image = page.getByAltText('Original');
    if (fixture.mimeType === 'image/avif' && browserName === 'webkit') {
      await expect(page.getByText(/Failed to load image|could not be read by the browser/i)).toBeVisible();
      console.log('AVIF_NOT_SUPPORTED: this WebKit build rejects the valid AVIF fixture with the handled image decode error.');
      continue;
    }
    await expect(image, `Expected ${fixture.name} to preview after conversion input selection`).toBeVisible();
    await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
    const result = await captureDownload(page, page.getByRole('button', { name: 'Download', exact: true }), browserName);
    expect(result.filename).toMatch(/\.webp$/);
    const dimensions = await assertImageBuffer(page, result.bytes, 'image/webp');
    if (fixture.mimeType === 'image/avif') expect(dimensions).toEqual({ width: 640, height: 480 });
    await page.goto('/#metadata');
  }
});

test('unsupported TIFF and corrupt image data show errors without crashing', async ({ page }) => {
  await page.goto('/#compressor');
  await page.locator('input[type=file]').setInputFiles({ name: 'unsupported.tiff', mimeType: 'image/tiff', buffer: Buffer.from('not a TIFF') });
  await expect(page.getByText(/Failed to load image|could not be read/i)).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('broken PNG bytes') });
  await expect(page.getByText(/Failed to load image|could not be read/i)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('upload controls are keyboard accessible and primary views pass axe checks', async ({ page }) => {
  await page.goto('/');
  const homeA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(homeA11y.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(', ')} (${node.failureSummary})`))).toEqual([]);
  await page.getByRole('button', { name: /Dark Emerald/ }).click();
  await page.waitForTimeout(250);
  const lightA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(lightA11y.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(', ')} (${node.failureSummary})`))).toEqual([]);
  await page.goto('/#compressor');
  const upload = page.getByRole('button', { name: /Drop your images here/ });
  await upload.focus();
  await expect(upload).toBeFocused();
  const toolA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(toolA11y.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(', ')} (${node.failureSummary})`))).toEqual([]);
});

test('Base64 clipboard copy succeeds with permission and degrades clearly without Clipboard API', async ({ page, browserName }) => {
  if (browserName === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/#base64');
    await page.locator('input[type=file]').setInputFiles(await pngFile(page));
    await page.getByRole('button', { name: 'Encode image' }).click();
    const value = await page.locator('textarea').inputValue();
    await page.getByRole('button', { name: 'Copy data URL' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(value);
  }

  const noClipboardPage = await page.context().newPage();
  await noClipboardPage.addInitScript(() => Object.defineProperty(Object.getPrototypeOf(navigator), 'clipboard', { configurable: true, get: () => undefined }));
  await noClipboardPage.goto('/#base64');
  await noClipboardPage.locator('input[type=file]').setInputFiles(await pngFile(noClipboardPage));
  await noClipboardPage.getByRole('button', { name: 'Encode image' }).click();
  await noClipboardPage.getByRole('button', { name: 'Copy data URL' }).click();
  await expect(noClipboardPage.getByText('Clipboard access is unavailable in this browser.')).toBeVisible();
  await noClipboardPage.close();
});

test('1 MB, 5 MB, 10 MB and 25 MB images process locally below the upload cap', async ({ page, browserName }) => {
  test.setTimeout(120000);
  await page.goto('/#compressor');
  const sizes = [[600, 600], [1400, 1300], [1850, 1800], [2800, 3000]];
  const measurements = [];
  for (const [width, height] of sizes) {
    const encoded = await page.evaluate(({ width, height }) => {
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d'); const pixels = context.createImageData(width, height);
      let seed = 0x12345678;
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        pixels.data[i] = seed & 255; pixels.data[i + 1] = (seed >>> 8) & 255; pixels.data[i + 2] = (seed >>> 16) & 255; pixels.data[i + 3] = 255;
      }
      context.putImageData(pixels, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1];
    }, { width, height });
    const buffer = Buffer.from(encoded, 'base64');
    expect(buffer.byteLength).toBeLessThan(40 * 1024 * 1024);
    const start = Date.now();
    await page.locator('input[type=file]').setInputFiles({ name: `large-${width}x${height}.png`, mimeType: 'image/png', buffer });
    await expect.poll(() => page.getByAltText('Compressed').evaluate((image) => image.naturalWidth), { timeout: 30000 }).toBe(width);
    await page.getByRole('button', { name: 'Download', exact: true }).waitFor();
    const outputDataUrl = await page.getByAltText('Compressed').getAttribute('src');
    const outputBytes = Buffer.from(outputDataUrl.split(',')[1], 'base64').byteLength;
    expect(outputBytes, `expected quality-80 output to reduce ${buffer.byteLength} bytes`).toBeLessThan(buffer.byteLength);
    const milliseconds = Date.now() - start;
    measurements.push({ bytes: buffer.byteLength, outputBytes, milliseconds });
  }
  expect(measurements).toHaveLength(4);
  console.log(`Large image processing measurements: ${JSON.stringify(measurements)}`);
});

test('JPEG quality control changes the real encoded output size', async ({ page }) => {
  await page.goto('/#compressor');
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 480;
    const context = canvas.getContext('2d'); const pixels = context.createImageData(canvas.width, canvas.height);
    let seed = 91439;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels.data[i] = seed & 255; pixels.data[i + 1] = seed >>> 8 & 255; pixels.data[i + 2] = seed >>> 16 & 255; pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0); return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'quality.png', mimeType: 'image/png', buffer: Buffer.from(encoded, 'base64') });
  await expect(page.getByAltText('Compressed')).toBeVisible();
  const quality = page.getByLabel('Compression quality');
  const setQuality = async (value) => {
    const previousOutput = await page.getByAltText('Compressed').getAttribute('src');
    await quality.evaluate((input, next) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(next));
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
    await expect.poll(() => page.getByAltText('Compressed').getAttribute('src')).not.toBe(previousOutput);
    const output = await page.getByAltText('Compressed').getAttribute('src');
    return Buffer.from(output.split(',')[1], 'base64').byteLength;
  };
  const lowSize = await setQuality(20);
  const highSize = await setQuality(95);
  expect(highSize).toBeGreaterThan(lowSize);
});

test('watermark positions, meme captions, rounded alpha, and rotation boundaries affect real output', async ({ page }) => {
  const image = await solidPngFile(page, 240, 160);
  await page.goto('/#watermark');
  await page.locator('input[type=file]').setInputFiles(image);
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('QA');
  await page.getByLabel('Text color').fill('#ff0000');
  const watermarkPreview = page.getByAltText('Watermark Tool preview');
  const positionCounts = {};
  for (const position of ['top', 'middle', 'bottom']) {
    const previousOutput = await watermarkPreview.getAttribute('src');
    await page.getByLabel('Position').selectOption(position);
    await page.getByRole('button', { name: 'Apply changes' }).click();
    await expect.poll(() => watermarkPreview.getAttribute('src')).not.toBe(previousOutput);
    const counts = await watermarkPreview.evaluate(async (element) => {
      const image = new Image(); image.src = element.src; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const result = { top: 0, middle: 0, bottom: 0 };
      for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) {
        const offset = (y * canvas.width + x) * 4;
        if (pixels[offset] > pixels[offset + 1] + 70 && pixels[offset] > pixels[offset + 2] + 70 && pixels[offset] > 100) {
          result[y < canvas.height / 3 ? 'top' : y < canvas.height * 2 / 3 ? 'middle' : 'bottom'] += 1;
        }
      }
      return result;
    });
    positionCounts[position] = counts;
    expect(counts[position], `${position} watermark should draw red pixels in its selected region`).toBeGreaterThan(0);
  }
  expect(positionCounts.top.top).toBeGreaterThan(positionCounts.top.middle + positionCounts.top.bottom);
  expect(positionCounts.middle.middle).toBeGreaterThan(positionCounts.middle.top + positionCounts.middle.bottom);
  expect(positionCounts.bottom.bottom).toBeGreaterThan(positionCounts.bottom.top + positionCounts.bottom.middle);

  await page.goto('/#meme');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(image);
  await page.getByLabel('Top text').fill('TOP QA');
  await page.getByLabel('Bottom text').fill('BOTTOM QA');
  const previousMeme = await page.getByAltText('Meme Generator preview').getAttribute('src');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  const memePreview = page.getByAltText('Meme Generator preview');
  await expect.poll(() => memePreview.getAttribute('src')).not.toBe(previousMeme);
  const captionCounts = await memePreview.evaluate(async (element) => {
    const image = new Image(); image.src = element.src; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts = { top: 0, middle: 0, bottom: 0 };
    for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) {
      const index = (y * canvas.width + x) * 4;
      if (data[index] < 90 && data[index + 1] < 90 && data[index + 2] < 90) counts[y < canvas.height / 3 ? 'top' : y < canvas.height * 2 / 3 ? 'middle' : 'bottom'] += 1;
    }
    return counts;
  });
  expect(captionCounts.top).toBeGreaterThan(0);
  expect(captionCounts.bottom).toBeGreaterThan(0);
  expect(captionCounts.middle).toBeLessThan(captionCounts.top + captionCounts.bottom);

  await page.goto('/#rounded');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(image);
  await page.getByLabel('Corner radius').evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '120');
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const roundedPreview = page.getByAltText('Rounded Corners preview');
  const previousRounded = await roundedPreview.getAttribute('src');
  await page.getByRole('button', { name: 'Apply changes' }).click();
  await expect.poll(() => roundedPreview.getAttribute('src')).not.toBe(previousRounded);
  const roundedAlpha = await roundedPreview.evaluate(async (element) => {
    const image = new Image(); image.src = element.src; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    return { mime: element.src.slice(0, element.src.indexOf(';')), corner: context.getImageData(0, 0, 1, 1).data[3], center: context.getImageData(120, 80, 1, 1).data[3] };
  });
  expect(roundedAlpha).toEqual({ mime: 'data:image/png', corner: 0, center: 255 });

  await page.goto('/#rotator');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page, 240, 160));
  const rotation = page.getByRole('slider').first();
  const rotatedPreview = page.getByAltText('Rotator & Flipper preview');
  const setAngle = async (angle, waitForUpdate = true) => {
    await rotation.evaluate((input, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(value));
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    }, angle);
    const previousRotation = await rotatedPreview.getAttribute('src');
    await page.getByRole('button', { name: 'Apply changes' }).click();
    if (waitForUpdate) await expect.poll(() => rotatedPreview.getAttribute('src')).not.toBe(previousRotation);
    return rotatedPreview.evaluate(async (element) => {
      const image = new Image(); image.src = element.src; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      return { width: image.naturalWidth, height: image.naturalHeight, pixel: [...context.getImageData(10, 10, 1, 1).data].slice(0, 3) };
    });
  };
  const zero = await setAngle(0);
  const negativeBoundary = await setAngle(-180);
  const positiveBoundary = await setAngle(180, false);
  expect(zero).toMatchObject({ width: 240, height: 160 });
  expect(negativeBoundary).toMatchObject({ width: 240, height: 160 });
  expect(positiveBoundary).toMatchObject({ width: 240, height: 160 });
  expect(zero.pixel[0]).toBeGreaterThan(200);
  expect(zero.pixel[1]).toBeLessThan(100);
  for (const boundary of [negativeBoundary, positiveBoundary]) {
    expect(boundary.pixel[0]).toBeGreaterThan(200);
    expect(boundary.pixel[1]).toBeGreaterThan(200);
    expect(boundary.pixel[2]).toBeGreaterThan(200);
  }
});

test('extreme crop ratios and all social presets produce their requested dimensions', async ({ page, browserName }) => {
  await page.goto('/#cropper');
  await page.locator('input[type=file]').setInputFiles(await pngFile(page, 160, 40));
  for (const [ratio, expected] of [['9:16', 9 / 16], ['16:9', 16 / 9]]) {
    await page.getByRole('button', { name: ratio, exact: true }).first().click();
    const captured = await captureDownload(page, page.getByRole('button', { name: 'Crop & Download' }), browserName);
    const dimensions = await assertImageBuffer(page, captured.bytes);
    expect(dimensions.width / dimensions.height).toBeCloseTo(expected, 1);
  }

  await page.goto('/#social');
  if (await page.getByRole('button', { name: 'Choose another image' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Choose another image' }).click();
  await page.locator('input[type=file]').setInputFiles(await pngFile(page, 24, 16));
  const presets = [
    ['instagram', 1080, 1080],
    ['youtube', 1280, 720],
    ['facebook', 1200, 630],
    ['linkedin', 1200, 627],
  ];
  for (const [preset, width, height] of presets) {
    await page.getByLabel('Post preset').selectOption(preset);
    await page.getByRole('button', { name: 'Apply changes' }).click();
    await expect.poll(() => page.getByAltText('Social Resizer preview').evaluate((image) => [image.naturalWidth, image.naturalHeight])).toEqual([width, height]);
  }
});
