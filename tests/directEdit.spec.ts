import { TID } from '$/constants';
import type { Page } from '@playwright/test';
import { nodeByText, resetView } from './helpers/canvas';
import { openNewMenu } from './helpers/shell';
import { expect, t, test } from './test';

// Working on the diagram itself: the rename typed over the object, a double click on the
// empty canvas (or inside a lane) adding a shape there, and the phone-width layout whose
// tabs show one pane at a time.
const flow = `swimlane-beta LR
  subgraph Sales
    A[Order] --> B[Check]
  end
  subgraph Stock
    C[Pick]
  end
  B --> C`;
const urlFor = (code: string) =>
  `/edit#base64:${Buffer.from(JSON.stringify({ code, mermaid: '{}' })).toString('base64')}`;
const stored = async (page: Page) =>
  page
    .evaluate(
      () => (JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { code?: string }).code ?? ''
    )
    .then((code) => code.replaceAll('\r\n', '\n'));
// The diagram is drawn and its objects are listed (a click selects one).
const ready = async (page: Page, text: string) => {
  await nodeByText(page, text).click();
  await expect(page.getByTestId(TID.selectionOutline)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId(TID.selectionOutline)).toBeHidden();
};
const viewBox = async (page: Page) => {
  const box = await page.locator('#view').boundingBox();
  if (!box) throw new Error('no view');
  return box;
};

test.describe('Editing on the diagram', () => {
  test.use({ viewport: { height: 900, width: 1400 } });

  test('the rename field sits over the shape it renames', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    const shape = nodeByText(page, 'Check');
    await shape.dblclick();
    const field = page.getByTestId(TID.canvasRename);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('Check');
    const [at, over] = [await shape.boundingBox(), await field.boundingBox()];
    if (!at || !over) throw new Error('not drawn');
    // Centred on the shape, within a few pixels.
    expect(Math.abs(at.x + at.width / 2 - (over.x + over.width / 2))).toBeLessThan(4);
    expect(Math.abs(at.y + at.height / 2 - (over.y + over.height / 2))).toBeLessThan(4);
    await page.keyboard.press('Escape');
    await expect(field).toBeHidden();
  });

  test('works with the settings panel folded away', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    await page.getByTestId(TID.inspCollapse).click();
    await expect(page.getByTestId(TID.wsInspectorRail)).toBeVisible();
    await nodeByText(page, 'Order').dblclick();
    await expect(page.getByTestId(TID.canvasRename)).toBeFocused();
    await page.keyboard.type('受注');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page)).toContain('A["受注"]');
    // The panel stays folded.
    await expect(page.getByTestId(TID.wsInspectorRail)).toBeVisible();
  });

  test('Enter applies the name, and the next Enter adds the next shape', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor('flowchart TD\n  A[Start] --> B[End]'));
    await editPage.checkTextInView('End');
    await nodeByText(page, 'End').click();
    await page.keyboard.press('F2');
    await page.keyboard.type('Finish');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page)).toContain('B["Finish"]');
    await page.keyboard.press('Enter');
    const field = page.getByTestId(TID.canvasRename);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(t('sel.newNode'));
    await page.keyboard.type('Archive');
    await page.keyboard.press('Enter');
    // The name is applied once the shape is in the code.
    await expect.poll(() => stored(page)).toMatch(/n\d\["Archive"\]/);
    expect(await stored(page)).toMatch(/B --> n\d/);
  });

  test('a double click on the empty canvas adds a shape and opens its name', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor('flowchart TD\n  A[Start] --> B[End]'));
    await editPage.checkTextInView('End');
    await ready(page, 'End');
    const view = await viewBox(page);
    await page.mouse.dblclick(view.x + 30, view.y + view.height - 30);
    const field = page.getByTestId(TID.canvasRename);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(t('canvas.defaultProcess'));
    await page.keyboard.type('Review');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page)).toMatch(/n\d\["Review"\]/);
    // Alone: joined to nothing.
    expect(await stored(page)).not.toMatch(/--> n\d/);
    await editPage.checkTextInView('Review');
  });

  test('a double click inside a lane adds the shape to that lane; on its name, renames it', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    await ready(page, 'Pick');
    const lane = page.locator('#view g.cluster').filter({ hasText: 'Stock' }).first();
    // The whole lane in sight first (全体), as a user would: the pan the page opens with
    // can leave its edge under the code pane.
    await resetView(page);
    const view = await viewBox(page);
    await expect.poll(async () => ((await lane.boundingBox())?.x ?? 0) >= view.x).toBe(true);
    const box = await lane.boundingBox();
    if (!box) throw new Error('no lane');
    // Below the lane's name, away from the shape inside it.
    await page.mouse.dblclick(box.x + 12, box.y + box.height - 12);
    await expect(page.getByTestId(TID.canvasRename)).toBeFocused();
    await page.keyboard.type('梱包');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page)).toMatch(/subgraph Stock\n[\s\S]*n\d\["梱包"\][\s\S]*end/);
  });

  test('not on a diagram without shapes to add (a pie)', async ({ editPage, page }) => {
    const pie = 'pie title Pets\n  "Dogs": 3\n  "Cats": 2';
    await editPage.start(urlFor(pie));
    await editPage.checkTextInView('Dogs');
    const view = await viewBox(page);
    await page.mouse.dblclick(view.x + 20, view.y + view.height - 20);
    await expect(page.getByTestId(TID.canvasRename)).toHaveCount(0);
    expect(await stored(page)).toBe(pie);
  });

  test('a click into the panel’s 名前 still renames there', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    await nodeByText(page, 'Pick').click();
    const name = page.getByTestId(TID.inspName);
    await name.click();
    await expect(name).toBeFocused();
    await expect(page.getByTestId(TID.canvasRename)).toHaveCount(0);
    await name.fill('出庫');
    await name.press('Enter');
    await expect.poll(() => stored(page)).toContain('C["出庫"]');
  });
});

test.describe('Phone width', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('shows the diagram first, with tabs for the code and the settings', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    // Nothing runs off the side of the page.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390
    );
    const tabs = page.getByTestId(TID.wsNarrowTabs);
    await expect(tabs).toBeVisible();
    await expect(page.getByTestId(`${TID.wsNarrowTabs}-diagram`)).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(page.getByTestId(TID.wsCanvasPane)).toBeVisible();
    await expect(page.getByTestId(TID.wsCodePane)).toBeHidden();
    await expect(page.getByTestId(TID.wsInspectorPane)).toBeHidden();
    // Every header button is on screen.
    for (const id of [
      TID.wsNewMenu,
      TID.wsShareButton,
      TID.wsExportButton,
      TID.themeToggleButton
    ]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box && box.x + box.width, id).toBeLessThanOrEqual(390);
    }

    // A shape picked on the diagram is the one the settings tab shows.
    await nodeByText(page, 'Pick').click();
    await page.getByTestId(`${TID.wsNarrowTabs}-panel`).click();
    await expect(page.getByTestId(TID.wsInspectorPane)).toBeVisible();
    await expect(page.getByTestId(TID.inspName)).toHaveValue('Pick');

    await page.getByTestId(`${TID.wsNarrowTabs}-code`).click();
    await expect(page.getByTestId(TID.wsCodePane)).toBeVisible();
    await expect(page.getByTestId(TID.wsCanvasPane)).toBeHidden();

    // Back to the diagram, still drawn.
    await page.getByTestId(`${TID.wsNarrowTabs}-diagram`).click();
    await editPage.checkTextInView('Pick');
  });

  test('a shape added from the 設定 tab is named there, the diagram being out of sight', async ({
    editPage,
    page
  }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    await nodeByText(page, 'Pick').click();
    await page.getByTestId(`${TID.wsNarrowTabs}-panel`).click();
    await page.getByTestId(TID.inspAddNext).click();
    const name = page.getByTestId(TID.inspName);
    await expect(name).toBeFocused();
    await page.keyboard.type('出荷');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page)).toContain('"出荷"');
  });

  test('the header keeps 新規 and its items', async ({ editPage, page }) => {
    await editPage.start(urlFor(flow));
    await editPage.checkTextInView('Pick');
    await openNewMenu(page);
    await expect(page.getByTestId(TID.resetAllButton)).toBeVisible();
  });
});

test('the folded panes stay folded after a visit to phone width', async ({ editPage, page }) => {
  await page.setViewportSize({ height: 900, width: 1400 });
  await editPage.start(urlFor(flow));
  await editPage.checkTextInView('Pick');
  await page.getByTestId(TID.wsCodeCollapse).click();
  await expect(page.getByTestId(TID.wsCodeRail)).toBeVisible();
  await page.setViewportSize({ height: 844, width: 390 });
  await expect(page.getByTestId(TID.wsNarrowTabs)).toBeVisible();
  await page.setViewportSize({ height: 900, width: 1400 });
  await expect(page.getByTestId(TID.wsCodeRail)).toBeVisible();
  await editPage.checkTextInView('Pick');
  await page.reload();
  await expect(page.getByTestId(TID.wsCodeRail)).toBeVisible();
});
