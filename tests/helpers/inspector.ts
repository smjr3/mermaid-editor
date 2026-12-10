import { TID } from '$/constants';
import { expect, type Page } from '@playwright/test';

/** The inspector (right column): 図全体, or the selected object's rows (W3). */

export const panel = (page: Page) => page.getByTestId(TID.inspPanel);

/** A generic field row by its `data-key`. */
export const field = (page: Page, key: string) =>
  panel(page).locator(`[data-testid="${TID.inspField}"][data-key="${key}"]`);

/** One tab of the target switcher over the panel (図全体 / 図形 / 矢印 / …), by its id. */
export const tab = (page: Page, id: string) =>
  panel(page).locator(`[data-testid="${TID.inspTab}"][data-tab="${id}"]`);

/** The active tab: 図全体 with nothing selected, else the selection's kind. */
export const activeTab = (page: Page) =>
  panel(page).locator(`[data-testid="${TID.inspTab}"][aria-selected="true"]`);

/** Asserts that something is selected: a tab other than 図全体 is active. */
export const expectSelected = (page: Page) =>
  expect(activeTab(page)).not.toHaveAttribute('data-tab', 'all');

/** Asserts that nothing is selected: 図全体 is active. */
export const expectAtRoot = (page: Page) =>
  expect(activeTab(page)).toHaveAttribute('data-tab', 'all');

/** The 図全体 tab, which clears the selection and goes back to the whole diagram. */
export const backToRoot = (page: Page) => tab(page, 'all').click();

export const closeSelection = backToRoot;

/** Picks an option of a Segmented control by value (`${testID}-${value}`). */
export const segment = (page: Page, testID: string, value: string) =>
  page.getByTestId(`${testID}-${value}`).click();

/** Back to 図全体, when something is selected or a tab's list is open. */
export const toRoot = async (page: Page): Promise<void> => {
  await backToRoot(page);
  await expectAtRoot(page);
  await expect(page.getByTestId(TID.inspPicker)).toHaveCount(0);
};

/** What the breadcrumb names (insp.crumb.*), or undefined at 図全体. */
export const crumb = (page: Page) => panel(page).locator('[data-crumb]');

/** An item of the list a tab opens, by the object's id. */
export const pickItem = (page: Page, id: string) =>
  page.locator(`[data-testid="${TID.inspPickItem}"][data-id="${id}"]`);

/** Opens a tab's list and asserts it is shown. */
export const openTab = async (page: Page, id: string): Promise<void> => {
  await tab(page, id).click();
  await expect(page.getByTestId(TID.inspPicker)).toHaveAttribute('data-tab', id);
};

/**
 * Selects an object by its id from the tabs over the panel: opens each object tab in
 * turn until one lists it, then clicks it.
 */
export const pickObject = async (page: Page, id: string): Promise<void> => {
  await toRoot(page);
  const tabs = panel(page).locator(
    `[data-testid="${TID.inspTab}"]:not([data-tab="all"]):not([data-tab="edge"])`
  );
  const ids = await tabs.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-tab') ?? '')
  );
  for (const tabId of ids) {
    await openTab(page, tabId);
    const item = pickItem(page, id);
    if ((await item.count()) > 0) {
      await item.click();
      await expectSelected(page);
      return;
    }
  }
  throw new Error(`no tab lists "${id}" (tabs: ${ids.join(', ')})`);
};

/** Selects an arrow by its position from the 矢印 tab's list. */
export const pickEdge = async (page: Page, index: number): Promise<void> => {
  await toRoot(page);
  await openTab(page, 'edge');
  await page.locator(`[data-testid="${TID.inspPickItem}"][data-index="${index}"]`).click();
  await expect(crumb(page)).toHaveAttribute('data-crumb', 'insp.crumb.edge');
};

/** The 見た目 popover's content, while it is open (not while it animates shut). */
const lookContent = (page: Page) =>
  page.locator(`[data-testid="${TID.inspLookContent}"][data-state="open"]`);

/**
 * Opens 図全体's 見た目 popover (the theme cards, the built-in theme, font, hand-drawn,
 * line colour). A closed popover fades out for a moment and still counts as visible,
 * so what is open is read from the trigger's aria-expanded, never from visibility.
 */
export const openLook = async (page: Page): Promise<void> => {
  const trigger = page.getByTestId(TID.lookPopover);
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
    // Let a closing one finish before clicking, or the click lands on nothing.
    await expect(page.getByTestId(TID.inspLookContent)).toBeHidden();
    await trigger.click();
  }
  await expect(lookContent(page)).toBeVisible();
};

/**
 * Opens 図全体's 詳細 popover (ELK's own options, the accessible title and description),
 * read from the trigger's aria-expanded as 見た目's is.
 */
export const openDetails = async (page: Page): Promise<void> => {
  const trigger = page.getByTestId(TID.inspDetailsPopover);
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
    await expect(page.getByTestId(TID.inspDetailsContent)).toBeHidden();
    await trigger.click();
  }
  await expect(
    page.locator(`[data-testid="${TID.inspDetailsContent}"][data-state="open"]`)
  ).toBeVisible();
};

/** Closes the 見た目 popover with Escape. */
export const closeLook = async (page: Page): Promise<void> => {
  const trigger = page.getByTestId(TID.lookPopover);
  if ((await trigger.getAttribute('aria-expanded')) === 'true') {
    await page.keyboard.press('Escape');
  }
  await expect(page.getByTestId(TID.inspLookContent)).toBeHidden();
};

/** Types a new name into the 名前 (or ラベル) field and applies it with Enter. */
export const renameTo = async (page: Page, testID: string, name: string): Promise<void> => {
  const input = page.getByTestId(testID);
  await input.click();
  await input.fill(name);
  await input.press('Enter');
};

/** The names the selected arrow's 出元 and 出先 lists show (the ends of 「つなぐ」). */
export const edgeEnds = (page: Page) =>
  page.getByTestId(TID.inspEdgeEnds).locator('option:checked');
