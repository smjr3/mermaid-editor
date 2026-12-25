import { resolve } from '$app/paths';
import { defaultState } from '$/constants';
import type { State } from '$/types';
import { serializeState } from './serde';

/**
 * Local: the link that opens `code` as a fresh diagram in a new editor tab (the 新規
 * dialog's results), the same hash link a shared diagram uses. `pan`/`zoom` null: a link
 * without them keeps the view the new tab's stored state had (the browser's last
 * diagram); null drops it, so the new diagram is fitted (stateGuard.ts). The config is
 * empty so the editor-managed theme applies, unless a マイテンプレート brings its own
 * config and 手描き風 switch (myTemplates.svelte.ts).
 */
export const newTabHref = (
  code: string,
  { mermaid = '{}', rough = false }: { mermaid?: string; rough?: boolean } = {}
): string =>
  `${resolve('/edit', {})}#${serializeState({
    ...defaultState,
    code,
    mermaid,
    pan: null,
    rough,
    zoom: null
  } as unknown as State)}`;
