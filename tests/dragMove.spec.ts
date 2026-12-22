import { TID } from '$/constants';
import type { Locator, Page } from '@playwright/test';
import { resetView } from './helpers/canvas';
import { expect, test } from './test';

// Dragging a shape (dragMove.ts, SelectionLayer.svelte): dropped in another lane it moves
// there, dropped beside the shapes of its row it takes that place; the code says so, and
// nothing invisible is added. Escape puts it back.
const urlFor = (code: string) =>
  `/edit#base64:${Buffer.from(JSON.stringify({ code, mermaid: '{}' })).toString('base64')}`;

const code = (page: Page) =>
  page
    .evaluate(
      () => (JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { code: string }).code
    )
    .then((text) => text.replaceAll('\r\n', '\n'));
const node = (page: Page, text: string) => page.locator('#view .node', { hasText: text }).first();

const centre = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('box missing');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Presses on `from`, moves to `to` in steps and lets go unless `release` is false. */
const dragTo = async (
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  release = true
) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  if (release) await page.mouse.up();
};

test.describe('Dragging a shape', () => {
  test.use({ viewport: { height: 900, width: 1400 } });

  test('dropped in another subgraph, it moves there', async ({ editPage, page }) => {
    await editPage.start(
      urlFor(
        'flowchart LR\n  subgraph s1[Sales]\n    A[Order]\n  end\n  subgraph s2[Billing]\n    B[Invoice]\n  end\n  A --> B'
      )
    );
    await editPage.checkTextInView('Invoice');
    const target = await centre(page.locator('#view g.cluster', { hasText: 'Billing' }).first());
    const invoice = await node(page, 'Invoice').boundingBox();
    if (!invoice) throw new Error('box missing');
    // Inside the Billing subgraph, but not on its shape.
    await dragTo(
      page,
      await centre(node(page, 'Order')),
      {
        x: target.x,
        y: invoice.y + invoice.height + 6
      },
      false
    );
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'true');
    await expect(page.getByTestId(TID.dragTarget)).toBeVisible();
    await page.mouse.up();
    await expect
      .poll(() => code(page))
      .toMatch(/subgraph s2\[Billing\][\s\S]*A\[Order\][\s\S]*end/);
    expect(await code(page)).not.toContain('~~~');
  });

  test('in a swimlane, dropped in another lane, it moves there', async ({ editPage, page }) => {
    await editPage.start(
      urlFor(
        'swimlane-beta LR\n  subgraph sales[Sales]\n    A[Order]\n    C[Check]\n  end\n  subgraph bill[Billing]\n    B[Invoice]\n  end\n  A --> C --> B'
      )
    );
    await editPage.checkTextInView('Invoice');
    const invoice = await node(page, 'Invoice').boundingBox();
    if (!invoice) throw new Error('box missing');
    await dragTo(
      page,
      await centre(node(page, 'Check')),
      {
        x: invoice.x - 30,
        y: invoice.y + invoice.height / 2
      },
      false
    );
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'true');
    await page.mouse.up();
    await expect
      .poll(() => code(page))
      .toMatch(/subgraph bill\[Billing\][\s\S]*C\[Check\][\s\S]*end/);
  });

  test('in an architecture diagram, dropped in another group, it moves there', async ({
    editPage,
    page
  }) => {
    await editPage.start(
      urlFor(
        'architecture-beta\n  group g1(cloud)[One]\n  group g2(cloud)[Two]\n  service a(server)[Alpha] in g1\n  service b(database)[Beta] in g2\n  service c(disk)[Gamma] in g2\n  a:R --> L:b\n  b:B --> T:c'
      )
    );
    await editPage.checkTextInView('Gamma');
    // The whole diagram in sight first (全体), as a user would: the pan the page opens with
    // can leave a group under the code pane.
    await resetView(page);
    const view = await page.locator('#view').boundingBox();
    if (!view) throw new Error('view missing');
    await expect
      .poll(
        async () =>
          ((await page.locator('#view [id$="-service-a"]').boundingBox())?.x ?? 0) >= view.x
      )
      .toBe(true);
    const two = await page.locator('#view rect[id$="-group-g2"]').boundingBox();
    if (!two) throw new Error('box missing');
    const alpha = page.locator('#view [id$="-service-a"]');
    // Selected first: the lists of the diagram are read by then.
    await alpha.click();
    await expect(page.getByTestId(TID.selectionOutline)).toHaveCount(1);
    await dragTo(page, await centre(alpha), { x: two.x + 8, y: two.y + two.height - 8 }, false);
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'true');
    await page.mouse.up();
    await expect.poll(() => code(page)).toContain('service a(server)[Alpha] in g2');
  });

  test('dropped beside its neighbours, it takes that place in the row', async ({
    editPage,
    page
  }) => {
    await editPage.start(
      urlFor(
        'flowchart TD\n  C{Decide}\n  C -->|One| D[Dee]\n  C -->|Two| E[Eee]\n  C -->|Three| F[Eff]'
      )
    );
    await editPage.checkTextInView('Eff');
    const dee = await node(page, 'Dee').boundingBox();
    if (!dee) throw new Error('box missing');
    await dragTo(page, await centre(node(page, 'Eff')), {
      x: dee.x - 10,
      y: dee.y + dee.height / 2
    });
    await expect.poll(() => code(page)).toMatch(/Three[\s\S]*One[\s\S]*Two/);
    // Drawn first in the row now.
    await expect
      .poll(async () => {
        const [f, d] = await Promise.all([
          node(page, 'Eff').boundingBox(),
          node(page, 'Dee').boundingBox()
        ]);
        return (f?.x ?? 0) < (d?.x ?? 0);
      })
      .toBe(true);
  });

  test('Escape puts it back; a drop with nowhere to go changes nothing', async ({
    editPage,
    page
  }) => {
    const source = 'flowchart TD\n  C{Decide}\n  C --> D[Dee]\n  C --> E[Eee]';
    await editPage.start(urlFor(source));
    await editPage.checkTextInView('Eee');
    const from = await centre(node(page, 'Eee'));
    const dee = await node(page, 'Dee').boundingBox();
    if (!dee) throw new Error('box missing');
    await dragTo(page, from, { x: dee.x - 10, y: dee.y + dee.height / 2 }, false);
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId(TID.dragGhost)).toBeHidden();
    await page.mouse.up();
    expect(await code(page)).toBe(source);

    // Far below the row: nowhere to go.
    await dragTo(page, from, { x: from.x, y: from.y + 300 }, false);
    await expect(page.getByTestId(TID.dragGhost)).toHaveAttribute('data-ok', 'false');
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await code(page)).toBe(source);
  });

  test('a quadrant chart’s point gets the coordinates it is dropped at', async ({
    editPage,
    page
  }) => {
    await editPage.start(
      urlFor(
        'quadrantChart\n  x-axis Low --> High\n  y-axis Low --> High\n  P1: [0.3, 0.6]\n  P2: [0.75, 0.2]'
      )
    );
    await editPage.checkTextInView('P1');
    const plot = page.locator('#view g.quadrants');
    const area = await plot.boundingBox();
    if (!area) throw new Error('box missing');
    const p1 = page.locator('#view g.data-point', { hasText: 'P1' }).locator('circle');
    // To x 0.8, y 0.9 of the plot.
    await dragTo(page, await centre(p1), {
      x: area.x + area.width * 0.8,
      y: area.y + area.height * 0.1
    });
    await expect.poll(() => code(page)).toMatch(/P1: \[0\.(79|8|81), 0\.(89|9|91)\]/);
    expect(await code(page)).toContain('P2: [0.75, 0.2]');
  });
});
