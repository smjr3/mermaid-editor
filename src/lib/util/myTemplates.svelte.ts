/**
 * Local: マイテンプレート, diagrams the user saved to start new ones from (the 新規
 * dialog's third tab, NewDiagramDialog.svelte). A template is the diagram's code, its
 * mermaid config and the 手描き風 switch; opening one starts a new tab through the
 * same link a shared diagram uses (newTab.ts), so its config passes the usual check of
 * a loaded state there. They travel in the editor's data file (userData.ts).
 */
import { persisted } from './persist.svelte';

export interface MyTemplate {
  id: string;
  name: string;
  code: string;
  mermaid: string;
  rough: boolean;
  time: number;
}

const MAX_TEMPLATES = 100;
const MAX_NAME = 60;
const MAX_CODE = 200_000;

const cleanName = (name: unknown): string =>
  typeof name === 'string' ? [...name.trim()].slice(0, MAX_NAME).join('') : '';

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const isConfigText = (text: string): boolean => {
  try {
    const value: unknown = JSON.parse(text);
    return !!value && typeof value === 'object' && !Array.isArray(value);
  } catch {
    return false;
  }
};

/** A template from outside (a file, an older store), checked; undefined when unusable. */
export const readTemplate = (value: unknown): MyTemplate | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const name = cleanName(raw.name);
  if (!name || typeof raw.code !== 'string' || !raw.code.trim()) return undefined;
  if (raw.code.length > MAX_CODE) return undefined;
  const mermaid = typeof raw.mermaid === 'string' && isConfigText(raw.mermaid) ? raw.mermaid : '{}';
  return {
    code: raw.code,
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    mermaid,
    name,
    rough: raw.rough === true,
    time: typeof raw.time === 'number' && Number.isFinite(raw.time) ? raw.time : Date.now()
  };
};

/**
 * Adds imported templates to a list. One with the same name and code as one already
 * there is skipped; one whose name is taken by another diagram gets a number.
 */
export const mergeTemplates = (
  current: MyTemplate[],
  incoming: MyTemplate[]
): { list: MyTemplate[]; added: number; skipped: number } => {
  const list = [...current];
  let added = 0;
  let skipped = 0;
  for (const template of incoming) {
    const duplicate = list.some(
      (other) => other.name === template.name && other.code === template.code
    );
    if (duplicate || list.length >= MAX_TEMPLATES) {
      skipped += 1;
      continue;
    }
    let name = template.name;
    for (let n = 2; list.some((other) => other.name === name); n += 1) {
      name = `${template.name} (${n})`;
    }
    list.push({ ...template, id: newId(), name });
    added += 1;
  }
  return { added, list, skipped };
};

const store = persisted<MyTemplate[]>('myTemplates', []);

export const myTemplates = {
  get list(): MyTemplate[] {
    const value: unknown = store.value;
    return Array.isArray(value)
      ? value.map(readTemplate).filter((item): item is MyTemplate => !!item)
      : [];
  },
  /** Saves a diagram under a name; one of the same name is replaced. */
  save(
    name: string,
    diagram: { code: string; mermaid: string; rough?: boolean }
  ): MyTemplate | undefined {
    const template = readTemplate({ ...diagram, id: newId(), name, time: Date.now() });
    if (!template) return undefined;
    const others = this.list.filter((item) => item.name !== template.name);
    if (others.length >= MAX_TEMPLATES) return undefined;
    store.value = [template, ...others];
    return template;
  },
  remove(id: string): void {
    store.value = this.list.filter((item) => item.id !== id);
  },
  merge(incoming: MyTemplate[]): { added: number; skipped: number } {
    const { added, list, skipped } = mergeTemplates(this.list, incoming);
    store.value = list;
    return { added, skipped };
  }
};
