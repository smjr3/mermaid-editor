/**
 * Local: the editor's data file, one JSON file that carries what a user made in this
 * browser to another one: マイテーマ (myThemes.svelte.ts), the pinned and recent
 * colours (colorRecent.svelte.ts), マイテンプレート (myTemplates.svelte.ts), imported
 * icon packs (customIconStore.ts) and the history (historyState.svelte.ts).
 *
 * The 見た目 popover writes a file with the themes and colours only; the header's
 * バックアップ writes every section. Reading is the same for both: each section the
 * file has is checked as strictly as its own import would be, and added to what is
 * here, never replacing it (a same-named icon pack is the exception: the file's wins,
 * as when the pack is imported again).
 */
import { allSavedEntries, restoreEntries } from '$/components/History/historyState.svelte';
import { t } from '$/i18n';
import type { HistoryEntry } from '$/types';
import { cleanColors, colorPinned, colorRecent } from './colorRecent.svelte';
import { sanitizeIconSet, type IconifyJSON } from './customIcons';
import { listIconPacks, saveIconPack } from './customIconStore';
import { iconPacks as bundledPacks } from './iconPacks';
import { myTemplates, readTemplate, type MyTemplate } from './myTemplates.svelte';
import { myThemes, readTheme, type MyTheme } from './myThemes.svelte';

export const DATA_FORMAT = 'mermaid-editor-data';
export const DATA_VERSION = 1;

export interface UserData {
  themes?: MyTheme[];
  pinnedColors?: string[];
  recentColors?: string[];
  templates?: MyTemplate[];
  iconPacks?: IconifyJSON[];
  history?: HistoryEntry[];
}

/** The file's text. Ids are left out of themes and templates: they are this browser's. */
export const dataFileText = (data: UserData): string =>
  JSON.stringify(
    {
      format: DATA_FORMAT,
      version: DATA_VERSION,
      ...(data.themes && {
        themes: data.themes.map(({ look, name, rough }) => ({ look, name, rough }))
      }),
      ...(data.pinnedColors && { pinnedColors: data.pinnedColors }),
      ...(data.recentColors && { recentColors: data.recentColors }),
      ...(data.templates && {
        templates: data.templates.map(({ code, mermaid, name, rough, time }) => ({
          code,
          mermaid,
          name,
          rough,
          time
        }))
      }),
      ...(data.iconPacks && { iconPacks: data.iconPacks }),
      ...(data.history && { history: data.history })
    },
    undefined,
    2
  );

/** The looks and colours, for the 見た目 popover's 書き出す. */
export const looksData = (): UserData => ({
  pinnedColors: colorPinned.list,
  recentColors: colorRecent.list,
  themes: myThemes.list
});

/** Everything, for the header's バックアップ. Icon packs are left out where storage fails. */
export const allData = async (): Promise<UserData> => {
  let packs: IconifyJSON[] = [];
  try {
    packs = typeof indexedDB === 'undefined' ? [] : await listIconPacks();
  } catch (error) {
    console.error('Icon packs not read for the backup', error);
  }
  return {
    ...looksData(),
    history: allSavedEntries(),
    iconPacks: packs,
    templates: myTemplates.list
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const listOf = <T>(value: unknown, read: (item: unknown) => T | undefined): T[] | undefined =>
  Array.isArray(value)
    ? value.map((item) => read(item)).filter((item): item is T => item !== undefined)
    : undefined;

const readPack = (value: unknown): IconifyJSON | undefined => {
  try {
    const pack = sanitizeIconSet(value);
    const bundled = bundledPacks.some(({ name }) => name === pack.prefix);
    return bundled || Object.keys(pack.icons).length === 0 ? undefined : pack;
  } catch {
    return undefined;
  }
};

export interface ParsedData extends Omit<UserData, 'history'> {
  /** Raw entries: the history import checks each one itself (`restoreEntries`). */
  history?: unknown[];
}

/** What a data file holds, checked; undefined when it is not one. */
export const parseDataFile = (text: string): ParsedData | undefined => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(value) || value.format !== DATA_FORMAT || typeof value.version !== 'number') {
    return undefined;
  }
  return {
    history: Array.isArray(value.history) ? value.history : undefined,
    iconPacks: listOf(value.iconPacks, readPack),
    pinnedColors: Array.isArray(value.pinnedColors) ? cleanColors(value.pinnedColors) : undefined,
    recentColors: Array.isArray(value.recentColors) ? cleanColors(value.recentColors) : undefined,
    templates: listOf(value.templates, readTemplate),
    themes: listOf(value.themes, readTheme)
  };
};

export interface RestoreSummary {
  themes: number;
  colors: number;
  templates: number;
  icons: number;
  history: number;
  skipped: number;
  iconsFailed: boolean;
}

/** Adds what a data file holds to this browser; undefined when the file is not one. */
export const restoreData = async (text: string): Promise<RestoreSummary | undefined> => {
  const data = parseDataFile(text);
  if (!data) return undefined;
  const summary: RestoreSummary = {
    colors: 0,
    history: 0,
    icons: 0,
    iconsFailed: false,
    skipped: 0,
    templates: 0,
    themes: 0
  };
  if (data.themes) {
    const { added, skipped } = myThemes.merge(data.themes);
    summary.themes = added;
    summary.skipped += skipped;
  }
  const colorsBefore = colorPinned.list.length + colorRecent.list.length;
  if (data.pinnedColors) colorPinned.merge(data.pinnedColors);
  if (data.recentColors) colorRecent.merge(data.recentColors);
  summary.colors = Math.max(0, colorPinned.list.length + colorRecent.list.length - colorsBefore);
  if (data.templates) {
    const { added, skipped } = myTemplates.merge(data.templates);
    summary.templates = added;
    summary.skipped += skipped;
  }
  if (data.history) {
    const { duplicates, invalid, restored } = restoreEntries(data.history);
    summary.history = restored;
    summary.skipped += duplicates + invalid;
  }
  for (const pack of data.iconPacks ?? []) {
    try {
      await saveIconPack(pack);
      summary.icons += 1;
    } catch (error) {
      console.error('Icon pack not restored', error);
      summary.iconsFailed = true;
    }
  }
  return summary;
};

/** What a restore did, in one line for a toast. */
export const summaryText = (summary: RestoreSummary): string => {
  const parts = [
    summary.themes > 0 && t('data.part.themes', { count: String(summary.themes) }),
    summary.colors > 0 && t('data.part.colors', { count: String(summary.colors) }),
    summary.templates > 0 && t('data.part.templates', { count: String(summary.templates) }),
    summary.icons > 0 && t('data.part.icons', { count: String(summary.icons) }),
    summary.history > 0 && t('data.part.history', { count: String(summary.history) })
  ].filter((part): part is string => !!part);
  const main =
    parts.length > 0
      ? t('data.restored', { parts: parts.join(t('data.separator')) })
      : t('data.nothingNew');
  const extra = [
    summary.skipped > 0 && t('data.skipped', { count: String(summary.skipped) }),
    summary.iconsFailed && t('data.iconsFailed')
  ].filter((part): part is string => !!part);
  return [main, ...extra].join(' ');
};

/** Lets the user pick a data file and restores it; the toast says what happened. */
export const pickAndRestore = (notify: (message: string) => void): void => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    let summary: RestoreSummary | undefined;
    try {
      summary = await restoreData(await file.text());
    } catch (error) {
      console.error('Data file not restored', error);
    }
    notify(summary ? summaryText(summary) : t('data.notDataFile'));
  });
  input.click();
};
