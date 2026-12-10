<script lang="ts">
  import { Button } from '$/components/ui/button';
  import { TID } from '$/constants';
  import { t } from '$/i18n';
  import { inputState } from '$/util/state.svelte';
  import { codeHistory } from '$/util/undoStack.svelte';
  import RedoIcon from '~icons/material-symbols/redo-rounded';
  import UndoIcon from '~icons/material-symbols/undo-rounded';

  // Local: undo / redo for the diagram code, whichever editor or card changed
  // it (undoStack.svelte.ts). Every code change passes through the input
  // state, so this is where the history sees it. A tool's change (written with
  // `updateDiagram`, unlike typing in the editor) is a step of its own at once.
  $effect(() => {
    codeHistory.record(inputState.code, { immediate: inputState.updateDiagram });
  });
</script>

<!-- In the header: they step through the diagram code whichever tab the code pane shows. -->
<Button
  variant="ghost"
  size="sm"
  class="px-2 md:px-3"
  data-testid={TID.undoButton}
  title={t('editor.undo')}
  aria-label={t('editor.undo')}
  disabled={!codeHistory.canUndo}
  onclick={() => codeHistory.undo()}>
  <UndoIcon />
</Button>
<Button
  variant="ghost"
  size="sm"
  class="px-2 md:px-3"
  data-testid={TID.redoButton}
  title={t('editor.redo')}
  aria-label={t('editor.redo')}
  disabled={!codeHistory.canRedo}
  onclick={() => codeHistory.redo()}>
  <RedoIcon />
</Button>
