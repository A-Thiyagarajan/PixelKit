import { test, expect } from '@playwright/test';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';

test('headed Firefox saves a real WebP download with its filename and valid image bytes', async ({ page }) => {
  await page.goto('/#converter');
  const pngData = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S2kAAAAASUVORK5CYII=';
  await page.locator('input[type=file]').setInputFiles({
    name: 'firefox-download-source.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngData, 'base64'),
  });
  await page.getByRole('button', { name: 'Download', exact: true }).waitFor();

  const output = page.getByAltText('Compressed');
  await expect(output).toBeVisible();
  const outputUrl = await output.getAttribute('src');
  expect(outputUrl).toMatch(/^data:image\/webp;base64,/);
  await page.evaluate(() => {
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) window.__nativeDownloadAnchor = { href: this.href, filename: this.download };
      return originalClick.call(this);
    };
  });

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toBe('pixelkit-compressed.webp');
  const anchor = await page.evaluate(() => window.__nativeDownloadAnchor);
  expect(anchor.filename).toBe('pixelkit-compressed.webp');
  expect(anchor.href).toMatch(/^data:application\/octet-stream;base64,/);

  const diskPath = join(tmpdir(), `pixelkit-firefox-${randomUUID()}.webp`);
  try {
    await download.saveAs(diskPath);
    const bytes = await readFile(diskPath);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WEBP');
    expect(bytes).toEqual(Buffer.from(outputUrl.split(',')[1], 'base64'));

    const decoded = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/webp;base64,${base64}`;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, bytes.toString('base64'));
    expect(decoded).toEqual({ width: 1, height: 1 });
  } finally {
    await rm(diskPath, { force: true });
  }
});
