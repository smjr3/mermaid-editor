/**
 * Local: opening a diagram from a file — 新規 ▾ ›「ファイルを開く…」, or a file dropped on
 * the editor. A `.mmd` / `.mermaid` / `.txt` file is the code as it is; from a Markdown
 * file the first ```mermaid block is taken. The code replaces the diagram as one
 * undoable step (the history keeps the previous one as well); nothing leaves the browser.
 */
import { t } from '$/i18n';
import { clearSelection } from './selection.svelte';
import { updateCode } from './state.svelte';

/** Larger than any diagram a person writes; a mistaken drop of a big file is refused. */
export const MAX_FILE_BYTES = 1_000_000;
export const FILE_ACCEPT = '.mmd,.mermaid,.md,.markdown,.txt,text/plain,text/markdown';

export type FileCode = { code: string } | { problem: 'empty' | 'backup' | 'noBlock' };

const fence = /^[ \t]*(```+|~~~+)[ \t]*mermaid[^\n]*\n([\s\S]*?)\n[ \t]*\1[ \t]*$/m;

/** The mermaid code a file's text holds. */
export const codeFromFile = (name: string, text: string): FileCode => {
  const clean = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  if (!clean.trim()) return { problem: 'empty' };
  // The editor's own backup (userData.ts) is restored from its own menu entry.
  if (/^\s*\{[\s\S]*"format"\s*:\s*"mermaid-editor-data"/.test(clean)) return { problem: 'backup' };
  const block = fence.exec(clean);
  if (block) return { code: block[2].trimEnd() };
  if (/\.(?:md|markdown)$/i.test(name)) return { problem: 'noBlock' };
  return { code: clean.trimEnd() };
};

/** Replaces the diagram with a file's code; says what happened. True when it was opened. */
export const openFile = async (file: File, notify: (message: string) => void): Promise<boolean> => {
  if (file.size > MAX_FILE_BYTES) {
    notify(t('file.tooLarge', { name: file.name }));
    return false;
  }
  let text: string;
  try {
    text = await file.text();
  } catch {
    notify(t('file.unreadable', { name: file.name }));
    return false;
  }
  const result = codeFromFile(file.name, text);
  if ('problem' in result) {
    notify(t(`file.${result.problem}`, { name: file.name }));
    return false;
  }
  clearSelection();
  updateCode(result.code, { resetPanZoom: true, updateDiagram: true });
  notify(t('file.opened', { name: file.name }));
  return true;
};

/** Asks for a file with the browser's own dialog, and opens it. */
export const pickAndOpen = (notify: (message: string) => void): void => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = FILE_ACCEPT;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) void openFile(file, notify);
  });
  input.click();
};

/** Whether a drag carries files (not text dragged within the page). */
export const carriesFiles = (event: DragEvent): boolean =>
  [...(event.dataTransfer?.types ?? [])].includes('Files');
