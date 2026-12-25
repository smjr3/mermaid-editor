import { TID } from '$/constants';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { closeLook, openLook } from './helpers/inspector';
import { openNewDialog } from './helpers/newDlg';
import { expect, test } from './test';

const flow = `flowchart LR
  A[Order] --> B[Check]`;
const urlFor = (code: string, mermaid = '{}') =>
  `/edit#base64:${Buffer.from(JSON.stringify({ code, mermaid })).toString('base64')}`;

const config = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(
        (JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { mermaid?: string }).mermaid ??
          '{}'
      ) as { themeCSS?: string }
  );

/** Saves the download of `action` and returns its text. */
const downloadText = async (page: Page, action: () => Promise<unknown>) => {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  const path = await download.path();
  return { name: download.suggestedFilename(), path, text: await readFile(path, 'utf8') };
};

test.describe('マイテーマ', () => {
  test('saves the current look, applies it again, and travels as a file', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Order');
    await openLook(page);
    await page.getByTestId(`${TID.inspThemePreset}-neon`).click();
    await page.getByTestId(TID.myThemesSaveStart).click();
    await page.getByTestId(TID.myThemesName).fill('My neon');
    await page.getByTestId(TID.myThemesSave).click();
    await expect(page.getByTestId(TID.myThemesItem)).toHaveCount(1);
    await expect(page.getByTestId(TID.myThemesItem)).toHaveAttribute('aria-pressed', 'true');

    // Another theme, then the saved one again.
    await page.getByTestId(`${TID.inspThemePreset}-standard`).click();
    await expect(page.getByTestId(TID.myThemesItem)).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId(TID.myThemesItem).click();
    await expect.poll(async () => (await config(page)).themeCSS ?? '').toContain('neon');
    await closeLook(page);
    await expect(page.getByTestId(TID.inspLookName)).toHaveText('My neon');

    // Exported, removed, and read back from the file.
    await openLook(page);
    const file = await downloadText(page, () => page.getByTestId(TID.myThemesExport).click());
    expect(file.name).toBe('mermaid-themes.json');
    expect(file.text).toContain('My neon');
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByTestId(TID.myThemesDelete).click();
    await expect(page.getByTestId(TID.myThemesItem)).toHaveCount(0);
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId(TID.myThemesImport).click();
    await (await chooser).setFiles(file.path);
    await expect(page.getByTestId(TID.myThemesItem)).toHaveCount(1);
    await expect(page.getByTestId(TID.myThemesItem)).toContainText('My neon');
  });
});

test.describe('ピン留めした色', () => {
  test('a colour picked freely can be pinned and stays offered', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Order');
    await openLook(page);
    await page.getByTestId(`${TID.inspLineColor}-custom`).fill('#336699');
    await page.getByTestId(`${TID.inspLineColor}-pin`).click();
    await expect(page.getByTestId(`${TID.inspLineColor}-pinned-0`)).toHaveAttribute(
      'data-color',
      '#336699'
    );
    await page.reload();
    await editPage.checkTextInView('Order');
    await openLook(page);
    await expect(page.getByTestId(`${TID.inspLineColor}-pinned-0`)).toBeVisible();
  });
});

test.describe('マイテンプレート and the backup', () => {
  test('saves the diagram as a template and carries it in a backup', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Order');
    await openNewDialog(page, 'mine');
    await page.getByTestId(TID.newDlgMineName).fill('Order flow');
    await page.getByTestId(TID.newDlgMineSave).click();
    await expect(page.getByTestId(TID.newDlgMineItem)).toHaveCount(1);
    await expect(page.getByTestId(TID.newDlgMineStart)).toHaveAttribute('href', /#pako:/);
    await page.keyboard.press('Escape');

    await page.getByTestId(TID.wsNewMenu).click();
    const backup = await downloadText(page, () => page.getByTestId(TID.wsBackupExport).click());
    expect(backup.name).toMatch(/^mermaid-editor-backup-.*\.json$/);
    const data = JSON.parse(backup.text) as { templates: { name: string; code: string }[] };
    expect(data.templates[0]).toMatchObject({ code: flow, name: 'Order flow' });

    // A fresh browser: nothing saved, then the backup restored.
    await page.evaluate(() => localStorage.removeItem('myTemplates'));
    await page.reload();
    await editPage.checkTextInView('Order');
    await page.getByTestId(TID.wsNewMenu).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId(TID.wsBackupRestore).click();
    await (await chooser).setFiles(backup.path);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('myTemplates') ?? ''))
      .toContain('Order flow');
    await openNewDialog(page, 'mine');
    await expect(page.getByTestId(TID.newDlgMineItem)).toContainText('Order flow');
  });
});
