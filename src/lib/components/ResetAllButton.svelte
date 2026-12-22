<script lang="ts">
  import { Button } from '$/components/ui/button';
  import * as Dialog from '$/components/ui/dialog';
  import { TID } from '$/constants';
  import { t } from '$/i18n';
  import { clearSelection } from '$/util/selection.svelte';
  import { defaultState, replaceInputState } from '$/util/state.svelte';
  import { codeHistory } from '$/util/undoStack.svelte';
  import ResetIcon from '~icons/material-symbols/restart-alt-rounded';

  // Local: 「すべて消して最初から…」 at the foot of the header's 新規 menu — the diagram goes
  // back to the starter and every setting with it (config and theme, pan and zoom,
  // selection, the stored codeStore). History entries live under their own key and stay.
  // Rendered twice by the header: the menu item (`dialog={false}`) and, outside the menu,
  // the confirmation (`item={false}`), sharing `open`.
  let {
    dialog = true,
    item = true,
    onpick,
    open = $bindable(false)
  }: { dialog?: boolean; item?: boolean; onpick?: () => void; open?: boolean } = $props();

  const resetAll = () => {
    clearSelection();
    replaceInputState(structuredClone(defaultState));
    codeHistory.reset(defaultState.code);
    open = false;
  };
</script>

{#if item}
  <!-- An item of the header's 新規 menu: rarely needed and it clears everything, so not a
     button of its own beside 使い方 and 履歴. `onpick` closes the menu; the dialog lives
     outside it (the menu's content goes when it closes). -->
  <button
    type="button"
    class="flex items-center gap-2 rounded-sm px-3 py-2 text-left text-sm text-destructive hover:bg-muted [&_svg]:size-4"
    title={t('header.resetTooltip')}
    data-testid={TID.resetAllButton}
    onclick={() => {
      onpick?.();
      open = true;
    }}>
    <ResetIcon />
    {t('header.resetMenu')}
  </button>
{/if}

{#if dialog}
  <Dialog.Root bind:open>
    <Dialog.Content data-testid={TID.resetAllDialog}>
      <Dialog.Header>
        <Dialog.Title>{t('header.resetTitle')}</Dialog.Title>
        <Dialog.Description>{t('header.resetBody')}</Dialog.Description>
      </Dialog.Header>
      <Dialog.Footer>
        <Button variant="outline" data-testid={TID.resetAllCancel} onclick={() => (open = false)}>
          {t('header.resetCancel')}
        </Button>
        <Button variant="destructive" data-testid={TID.resetAllConfirm} onclick={resetAll}>
          {t('header.resetConfirm')}
        </Button>
      </Dialog.Footer>
    </Dialog.Content>
  </Dialog.Root>
{/if}
