/**
 * Local: マイテーマ, the looks a user saved from the inspector's 見た目 popover
 * (LookRow.svelte). They travel to another browser in the editor's data file
 * (userData.ts), with the colours, templates, icons and history.
 *
 * A look is the part of the mermaid config that makes the picture's style: `theme`
 * (unless it is one the editor manages, see `isManagedTheme`), `themeVariables`
 * (line colour and the font included), `themeCSS` (a named theme's CSS, its id with
 * it, so its background comes back too) and `fontFamily`; plus the editor's 手描き風
 * switch. Applying a look replaces those keys as a whole and keeps every other key.
 *
 * A file is someone else's config, so a theme read from one passes the same check as
 * a shared link (`findUnsafeConfigPaths`) and unsafe parts are dropped before saving.
 */
import { isManagedTheme } from './mermaid';
import { persisted } from './persist.svelte';
import { findUnsafeConfigPaths, stripConfigPaths } from './sanitize';
import type { MermaidConfig } from 'mermaid';

type Config = Record<string, unknown>;

export interface Look {
  theme?: string;
  themeVariables?: Config;
  themeCSS?: string;
  fontFamily?: string;
}

export interface MyTheme {
  id: string;
  name: string;
  look: Look;
  rough: boolean;
}

const MAX_THEMES = 50;
const MAX_NAME = 40;
const lookKeys = ['theme', 'themeVariables', 'themeCSS', 'fontFamily'] as const;

const isObject = (value: unknown): value is Config =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const parse = (config: string): Config | undefined => {
  try {
    const value: unknown = JSON.parse(config);
    return isObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

/** A look as a canonical value: only its own keys, the theme left out when managed. */
const cleanLook = (source: Config): Look => {
  const look: Look = {};
  if (typeof source.theme === 'string' && !isManagedTheme(source.theme)) {
    look.theme = source.theme;
  }
  if (isObject(source.themeVariables) && Object.keys(source.themeVariables).length > 0) {
    look.themeVariables = structuredClone(source.themeVariables);
  }
  if (typeof source.themeCSS === 'string' && source.themeCSS) look.themeCSS = source.themeCSS;
  if (typeof source.fontFamily === 'string' && source.fontFamily) {
    look.fontFamily = source.fontFamily;
  }
  return look;
};

/** The look of a config (JSON text); empty when the config does not parse. */
export const lookOf = (config: string): Look => {
  const parsed = parse(config);
  return parsed ? cleanLook(parsed) : {};
};

/** The config with the look's keys replaced as a whole; other keys are kept. */
export const applyLook = (config: string, look: Look): string => {
  const rest = Object.fromEntries(
    Object.entries(parse(config) ?? {}).filter(
      ([key]) => !(lookKeys as readonly string[]).includes(key)
    )
  );
  return JSON.stringify({ ...rest, ...structuredClone(look) }, undefined, 2);
};

const sortedJSON = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    isObject(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => a.localeCompare(b)))
      : inner
  );

/** Whether two looks (and their hand-drawn switches) are the same. */
export const sameLook = (a: Look, b: Look): boolean => sortedJSON(a) === sortedJSON(b);

/** Five dots for the card: background, fill, border, line, text, where the look has them. */
export const swatchesOf = (look: Look): string[] => {
  const variables = look.themeVariables ?? {};
  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const value = variables[key];
      if (typeof value === 'string' && /^#[\da-f]{3,8}$/i.test(value)) return value;
    }
    return undefined;
  };
  const colors = [
    pick('background', 'mainBkg'),
    pick('primaryColor', 'mainBkg'),
    pick('primaryBorderColor', 'nodeBorder'),
    pick('lineColor'),
    pick('primaryTextColor', 'textColor')
  ];
  const defaults = ['#ffffff', '#eceff1', '#9e9e9e', '#333333', '#1f2329'];
  return colors.map((color, index) => color ?? defaults[index]);
};

const cleanName = (name: unknown): string =>
  typeof name === 'string' ? [...name.trim()].slice(0, MAX_NAME).join('') : '';

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** A look from outside (a file, an older store): unsafe parts dropped, else undefined. */
const safeLook = (value: unknown): Look | undefined => {
  if (!isObject(value)) return undefined;
  const look = cleanLook(value) as Config;
  stripConfigPaths(look as MermaidConfig, findUnsafeConfigPaths(look as MermaidConfig));
  return cleanLook(look);
};

/** A theme from outside (a file, an older store), checked; undefined when unusable. */
export const readTheme = (value: unknown): MyTheme | undefined => {
  if (!isObject(value)) return undefined;
  const name = cleanName(value.name);
  const look = safeLook(value.look);
  if (!name || !look) return undefined;
  return {
    id: typeof value.id === 'string' && value.id ? value.id : newId(),
    look,
    name,
    rough: value.rough === true
  };
};

/**
 * Adds imported themes to a list. A theme with the same name and look as one already
 * there is skipped; one whose name is taken by a different look gets a number.
 */
export const mergeThemes = (
  current: MyTheme[],
  incoming: MyTheme[]
): { list: MyTheme[]; added: number; skipped: number } => {
  const list = [...current];
  let added = 0;
  let skipped = 0;
  for (const theme of incoming) {
    if (list.some((other) => other.name === theme.name && sameLook(other.look, theme.look))) {
      skipped += 1;
      continue;
    }
    if (list.length >= MAX_THEMES) {
      skipped += 1;
      continue;
    }
    let name = theme.name;
    for (let n = 2; list.some((other) => other.name === name); n += 1) {
      name = `${theme.name} (${n})`;
    }
    list.push({ ...theme, id: newId(), name });
    added += 1;
  }
  return { added, list, skipped };
};

const store = persisted<MyTheme[]>('myThemes', []);

export const myThemes = {
  /** Whatever an older or hand-edited store holds, only well-formed themes. */
  get list(): MyTheme[] {
    const value: unknown = store.value;
    return Array.isArray(value)
      ? value.map(readTheme).filter((theme): theme is MyTheme => !!theme)
      : [];
  },
  /** Saves the config's look under a name; a theme of the same name is replaced. */
  save(name: string, config: string, rough: boolean): MyTheme | undefined {
    const clean = cleanName(name);
    if (!clean) return undefined;
    const others = this.list.filter((theme) => theme.name !== clean);
    if (others.length >= MAX_THEMES) return undefined;
    const theme: MyTheme = { id: newId(), look: lookOf(config), name: clean, rough };
    store.value = [...others, theme];
    return theme;
  },
  remove(id: string): void {
    store.value = this.list.filter((theme) => theme.id !== id);
  },
  /** Adds the themes of an imported file; returns how many were added and skipped. */
  merge(incoming: MyTheme[]): { added: number; skipped: number } {
    const { added, list, skipped } = mergeThemes(this.list, incoming);
    store.value = list;
    return { added, skipped };
  }
};
