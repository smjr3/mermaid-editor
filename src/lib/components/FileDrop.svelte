<script lang="ts">
  // Local: a diagram file dropped anywhere on the editor opens it (openFile.ts). While a
  // file is dragged over the window a veil says so; a file of another kind is refused with
  // a word of why — and never opened by the browser in place of the editor, which is what
  // a drop on a page does when nothing takes it.
  import { TID } from '$/constants';
  import { t } from '$/i18n';
  import { notify } from '$/util/notify';
  import { carriesFiles, openFile } from '$/util/openFile';
  import OpenIcon from '~icons/material-symbols/file-open-outline-rounded';

  let depth = $state(0);
  const supported = /\.(?:mmd|mermaid|md|markdown|txt)$/i;

  const onEnter = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth += 1;
  };
  const onOver = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  };
  const onLeave = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    depth = Math.max(0, depth - 1);
  };
  const onDrop = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth = 0;
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    if (!supported.test(file.name)) {
      notify(t('file.unsupported', { name: file.name }));
      return;
    }
    void openFile(file, notify);
  };
</script>

<svelte:window ondragenter={onEnter} ondragover={onOver} ondragleave={onLeave} ondrop={onDrop} />

{#if depth > 0}
  <div
    class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/70"
    data-testid={TID.wsFileDrop}>
    <div
      class="flex items-center gap-2 rounded-lg border-2 border-dashed border-accent bg-card px-6 py-4 text-base shadow-lg [&_svg]:size-6">
      <OpenIcon aria-hidden="true" />
      {t('file.dropHere')}
    </div>
  </div>
{/if}
