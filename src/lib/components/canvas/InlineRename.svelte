<script lang="ts">
  import { TID } from '$/constants';
  import { t } from '$/i18n';
  import type { Box } from '$/util/diagramPick';
  import { selection } from '$/util/selection.svelte';
  import { selectionModel as model } from '$/util/selectionModel.svelte';
  import { tick, untrack } from 'svelte';

  // Local: the rename typed where the object is drawn, as in a drawing tool. F2, a double
  // click, Enter on an arrow, the bar's and the menu's 名前を変更 and a node just added open
  // it (`selection.renaming` with `renameIn === 'canvas'`): a field over the selected
  // object (`box`, relative to the diagram's host, from SelectionLayer), its text selected
  // so typing replaces it. The text lives in the selection model's draft
  // (selectionModel.svelte.ts), as the inspector's 名前 row's does, so a click elsewhere on
  // the diagram still applies it to the object it was typed for. Enter or Tab applies it,
  // Escape drops it, leaving the field applies it. A group (lane, subgraph) gets the field
  // along its top edge, where its name is drawn. If the selection is not drawn (the table
  // covers the diagram), the rename moves to the inspector's row after a moment.
  // `data-selection-ui`: a click here is not a click on the diagram.
  let { box, group = false }: { box: Box | undefined; group?: boolean } = $props();

  let input: HTMLInputElement | undefined = $state();
  const active = $derived(
    selection.renaming &&
      selection.renameIn === 'canvas' &&
      (model.draftLabel !== undefined || !model.object?.noRename)
  );
  const label = $derived(selection.current?.type === 'edge' ? t('sel.label') : t('sel.name'));

  // Opened (again), or the field just appeared: start the draft, focus it, select its text.
  $effect(() => {
    void selection.renameSession;
    if (!active || !input) return;
    const field = input;
    untrack(() => {
      model.startDraft();
      field.value = model.draft?.name ?? '';
      field.focus();
      // After the value reached the field: setting it moves the caret to the end.
      void tick().then(() => field.select());
    });
  });

  // The diagram out of sight (the 表 view over it, another tab at phone width): the
  // inspector's row takes the rename at once — the outline's box is kept while the
  // diagram is hidden, so it says nothing about whether the field can be seen.
  const diagramShown = () => {
    const view = document.querySelector('#view');
    if (!view || (view.checkVisibility && !view.checkVisibility())) return false;
    return !document.querySelector(`[data-testid="${TID.canvasTable}"][data-mode="table"]`);
  };
  const toPanel = () => {
    selection.renameIn = 'panel';
    selection.renameSession += 1;
  };
  $effect(() => {
    void selection.renameSession;
    if (!active) return;
    untrack(() => {
      if (!diagramShown()) toPanel();
    });
  });

  // Not drawn (a type whose objects cannot be found): the inspector's row takes the
  // rename, with what was typed so far.
  $effect(() => {
    // A node still being added is drawn once it is in the code: wait for it.
    if (!active || box || model.draftLabel !== undefined) return;
    const timer = setTimeout(() => {
      if (selection.renaming && selection.renameIn === 'canvas' && !box) toPanel();
    }, 1500);
    return () => clearTimeout(timer);
  });

  const width = $derived(box ? Math.max(box.width + 16, 160) : 0);
  const left = $derived(box ? box.left + box.width / 2 - width / 2 : 0);
  const top = $derived(box ? (group ? box.top + 2 : box.top + box.height / 2 - 16) : 0);

  const finish = () => {
    // The keys after this one are the selection's again (Enter adds the next shape …).
    input?.blur();
  };
  const onkeydown = (event: KeyboardEvent) => {
    // The Enter that confirms an IME conversion is not the one that applies the name.
    if (event.isComposing) return;
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      void model.commitDraft();
      finish();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      model.cancelDraft();
      finish();
    }
  };
  const onblur = () => {
    if (active) void model.commitDraft();
  };
</script>

<!-- Mounted for as long as the rename is open, so keys typed before the object is drawn
     (a node just added) land in it; out of sight until there is a place for it. -->
{#if active}
  <input
    bind:this={input}
    class="absolute z-20 h-8 rounded-md border-2 border-accent bg-background px-2 text-center text-sm text-foreground shadow-lg outline-none"
    class:opacity-0={!box}
    class:pointer-events-none={!box}
    style:left={`${left}px`}
    style:top={`${top}px`}
    style:width={`${width}px`}
    aria-label={label}
    data-selection-ui
    data-testid={TID.canvasRename}
    {onblur}
    {onkeydown}
    oninput={(event) => {
      if (model.draft) model.draft.name = event.currentTarget.value;
    }} />
{/if}
