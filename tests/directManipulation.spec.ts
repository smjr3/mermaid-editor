import { TID } from '$/constants';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';

// What can be done on the picture itself (2026-12-25): copy / paste / duplicate, an arrow
// drawn by dragging from a shape's handle, a shape put in the middle of an arrow, a box
// moved into another box, the code and the picture pointing at each other, the zoom keys,
// a file opened by dropping it, and the word over the picture that says what was done.
const urlFor = (code: string) =>
  `/edit#base64:${Buffer.from(JSON.stringify({ code, mermaid: '{}' })).toString('base64')}`;

const code = (page: Page) =>
  page
    .evaluate(
      () => (JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { code: string }).code
    )
    .then((text) => text.replaceAll('\r\n', '\n'));
const node = (page: Page, text: string) => page.locator('#view .node', { hasText: text }).first();
const cluster = (page: Page, text: string) =>
  page.locator('#view g.cluster', { hasText: text }).last();
const selected = (page: Page) =>
  page
    .getByTestId(TID.selectionOutline)
    .evaluateAll((outlines) => outlines.map((outline) => outline.getAttribute('data-selected')));

const centre = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('box missing');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const flow =
  'flowchart TD\n  A[Order] -->|ok| B{Check}\n  B --> C([Done])\n  style A fill:#fee,stroke:#f00';

test.describe('Working on the picture itself', () => {
  test.use({ viewport: { height: 900, width: 1400 } });

  test('Ctrl+D duplicates the selected shape with its look', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    await node(page, 'Order').click();
    await page.keyboard.press('Control+d');
    await expect.poll(() => code(page)).toContain('n1[Order]');
    expect(await code(page)).toContain('style n1 fill:#fee,stroke:#f00');
    await expect.poll(() => selected(page)).toEqual(['n1']);
    // What was done is said over the picture, with a way back.
    await expect(page.getByTestId(TID.selectionDone)).toBeVisible();
    await page.getByTestId(TID.selectionDoneUndo).click();
    await expect.poll(() => code(page)).toBe(flow);
  });

  test('Ctrl+C and Ctrl+V copy several shapes with the arrow between them', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    await node(page, 'Order').click();
    await node(page, 'Check').click({ modifiers: ['ControlOrMeta'] });
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect.poll(() => code(page)).toContain('n1 -->|ok| n2');
    const text = await code(page);
    expect(text).toContain('n1[Order]');
    expect(text).toContain('n2{Check}');
    await expect.poll(() => selected(page)).toEqual(['n1', 'n2']);
  });

  test('an arrow is drawn by dragging from the handle on a shape', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    await node(page, 'Done').hover();
    await expect(page.getByTestId(TID.hoverOutline)).toBeVisible();
    const handle = page.getByTestId(TID.connectHandle).first();
    await expect(handle).toBeVisible();
    const from = await centre(handle);
    const to = await centre(node(page, 'Order'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(page.getByTestId(TID.connectGuide)).toBeVisible();
    await expect(page.getByTestId(TID.connectTarget)).toBeVisible();
    await page.mouse.up();
    await expect.poll(() => code(page)).toContain('C --> A');
    await expect(page.getByTestId(TID.connectGuide)).toHaveCount(0);
  });

  test('a shape is put in the middle of an arrow, which keeps its label', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    await page.locator('#view .edgeLabel', { hasText: 'ok' }).first().click();
    await page
      .getByTestId(TID.selectionBar)
      .locator('[data-cmd="insertBetween"]:visible')
      .first()
      .click();
    await expect.poll(() => code(page)).toMatch(/A\[Order\] -->\|ok\| n1\[/);
    expect(await code(page)).toMatch(/n1 --> B\{Check\}/);
  });

  test('a box inside a box is dragged into another box', async ({ editPage, page }) => {
    await editPage.start(
      urlFor(
        'flowchart TD\n  subgraph Outer\n    subgraph Inner\n      A[Task A]\n    end\n    C[Task C]\n  end\n  subgraph Other\n    D[Task D]\n  end\n  A --> C --> D'
      )
    );
    await editPage.checkTextInView('Task D');
    const inner = await cluster(page, 'Inner').boundingBox();
    const other = await cluster(page, 'Other').boundingBox();
    if (!inner || !other) throw new Error('box missing');
    await page.mouse.move(inner.x + 10, inner.y + 10);
    await page.mouse.down();
    await page.mouse.move(other.x + other.width - 12, other.y + other.height - 10, { steps: 8 });
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'true');
    await page.mouse.up();
    await expect
      .poll(() => code(page))
      .toMatch(/subgraph Other\n\s+D\[Task D\]\n\s+subgraph Inner\n\s+A\[Task A\]\n\s+end\n\s+end/);
    // And back out of every box with 移動先 in the panel.
    await page.getByTestId(TID.inspLane).selectOption('');
    await expect.poll(() => code(page)).toMatch(/\n {2}subgraph Inner\n {4}A\[Task A\]\n {2}end/);
  });

  test('the picture marks its line in the code, and a click in the code points at its shape', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    await node(page, 'Done').click();
    await expect(page.locator('.monaco-editor .code-link-line')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.monaco-editor .code-link-line')).toHaveCount(0);
    await page.locator('.monaco-editor .view-line', { hasText: 'Order' }).click({
      position: { x: 30, y: 8 }
    });
    // Outlined, not selected: the panel beside the diagram stays as it is.
    await expect(page.getByTestId(TID.codePointOutline)).toBeVisible();
    await expect.poll(() => selected(page)).toEqual([]);
    await page.keyboard.type(' ');
    await expect(page.getByTestId(TID.codePointOutline)).toHaveCount(0);
  });

  test('Ctrl+0 fits the picture after zooming', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    // The picture's scale, to three places (the first number of the view's matrix).
    const scale = async () => {
      const transform = await page
        .locator('#view .svg-pan-zoom_viewport')
        .first()
        .getAttribute('transform');
      return Math.round(Number(/matrix\(([\d.]+)/.exec(transform ?? '')?.[1]) * 1000);
    };
    await page.getByTestId(TID.resetViewButton).click();
    const fitted = await scale();
    await node(page, 'Done').click();
    await page.keyboard.press('Control+=');
    await expect.poll(scale).toBeGreaterThan(fitted);
    await page.keyboard.press('Control+-');
    await page.keyboard.press('Control+-');
    await expect.poll(scale).toBeLessThan(fitted);
    await page.keyboard.press('Control+0');
    await expect.poll(scale).toBe(fitted);
  });

  test('a dropped file opens as the diagram', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Done');
    const drop = async (name: string, text: string) => {
      const data = await page.evaluateHandle(
        ([fileName, body]) => {
          const transfer = new DataTransfer();
          transfer.items.add(new File([body], fileName, { type: 'text/plain' }));
          return transfer;
        },
        [name, text]
      );
      await page.dispatchEvent('body', 'dragenter', { dataTransfer: data });
      await expect(page.getByTestId(TID.wsFileDrop)).toBeVisible();
      await page.dispatchEvent('body', 'drop', { dataTransfer: data });
      await expect(page.getByTestId(TID.wsFileDrop)).toHaveCount(0);
    };
    await drop('notes.md', '# Plan\n\n```mermaid\nflowchart LR\n  X[Dropped] --> Y\n```\n');
    await expect.poll(() => code(page)).toBe('flowchart LR\n  X[Dropped] --> Y');
    await editPage.checkTextInView('Dropped');
    // Another kind of file is refused, and the diagram stays.
    await drop('photo.png', 'not a diagram');
    expect(await code(page)).toBe('flowchart LR\n  X[Dropped] --> Y');
  });
});
