<script lang="ts" module>
  let editorInstances = 0;
</script>

<script lang="ts">
  import type { EditorProps } from '$/types';
  import { env } from '$/util/env';
  import { urls, validatedState } from '$/util/state.svelte';
  import { logMermaidChartClick } from '$/util/stats';
  import { AIPromptViewZoneManager } from '$lib/util/AIPromptViewZoneManager';
  import { linkCodeEditor } from '$lib/util/codeLink.svelte';
  import { diagramIds } from '$lib/util/diagramIds';
  import { registerEditorInserter } from '$lib/util/iconSearch';
  import { parse } from '$lib/util/mermaid';
  import { registerMermaidRename } from '$lib/util/mermaidRename';
  import { insertAtCursor } from '$lib/util/monacoInsert';
  import { notify } from '$lib/util/notify';
  import { initEditor } from '$lib/util/monacoExtra';
  import { errorDebug } from '$lib/util/util';
  import { mode } from 'mode-watcher';
  import * as monaco from 'monaco-editor';
  import monacoEditorWorker from 'monaco-editor/editor/editor.worker?worker';
  import monacoJsonWorker from 'monaco-editor/language/json/json.worker?worker';
  import { onMount } from 'svelte';
  import AIPromptPopup from './AIPromptPopup.svelte';

  const { onUpdate }: EditorProps = $props();

  let divElement: HTMLDivElement | undefined = $state();
  let aiPromptPopupElement: HTMLDivElement | undefined = $state();
  let editor: monaco.editor.IStandaloneCodeEditor | undefined;
  let editorOptions = {
    minimap: {
      enabled: false
    },
    overviewRulerLanes: 0,
    // Local: the margin only hosts the AI prompt button.
    glyphMargin: env.isEnabledAiFeatures,
    lineNumbersMinChars: 4
  } satisfies monaco.editor.IStandaloneEditorConstructionOptions;
  let currentText = '';
  let isUpdatingFromState = false;
  let showPopup = $state(false);
  let popupPosition = $state({ top: 0, lineNumber: 0 });
  let decorationsCollection: monaco.editor.IEditorDecorationsCollection | undefined;
  let input = $state('');
  let lastMouseLine = 0;
  const aiPromptManager = new AIPromptViewZoneManager();

  const applyEditorTheme = (currentMode: typeof mode.current) => {
    if (!editor) return;
    monaco.editor.setTheme(`mermaid${currentMode === 'dark' ? '-dark' : ''}`);
    divElement?.classList.toggle('mermaid-dark', currentMode === 'dark');
  };

  $effect(() => {
    applyEditorTheme(mode.current);
  });

  // Local: a path per editor instance, so swapping the panes (which mounts the new editor
  // before the old one is disposed) does not create a second model with the same URI.
  // The config schema matches on the file name, which stays config.json.
  editorInstances += 1;
  const instance = editorInstances;
  const jsonModel = monaco.editor.createModel(
    '',
    'json',
    monaco.Uri.parse(`internal://editor/${instance}/config.json`)
  );
  const mermaidModel = monaco.editor.createModel(
    '',
    'mermaid',
    monaco.Uri.parse(`internal://editor/${instance}/mermaid.mmd`)
  );

  const renderAIPromptGutterGlyphIcon = () => {
    decorationsCollection?.clear();
    // Local: with AI features off the popup is never rendered, so the button
    // would open an empty view zone that nothing can close.
    if (!editor || showPopup || !env.isEnabledAiFeatures) {
      return;
    }
    const model = editor.getModel();
    if (!model) {
      return;
    }

    if (lastMouseLine > 0 && model.id === mermaidModel.id) {
      decorationsCollection?.set([
        {
          range: new monaco.Range(lastMouseLine, 1, lastMouseLine, 1),
          options: {
            glyphMarginClassName: 'suggestion-icon'
          }
        }
      ]);
    }
  };

  const closePopup = () => {
    showPopup = false;
    input = '';
    aiPromptManager.hide();
    renderAIPromptGutterGlyphIcon();
  };

  const toggleAIPopup = (lineNumber: number) => {
    if (!divElement || !aiPromptPopupElement || !env.isEnabledAiFeatures) return;
    popupPosition = {
      top: 0,
      lineNumber
    };
    showPopup = !showPopup;
    if (showPopup) {
      aiPromptManager.show(popupPosition.lineNumber, aiPromptPopupElement, 100);
      editor?.setSelection(new monaco.Range(0, 0, 0, 0));
    } else {
      aiPromptManager.hide();
    }
    renderAIPromptGutterGlyphIcon();
  };

  onMount(() => {
    self.MonacoEnvironment = {
      getWorker(_, label) {
        if (label === 'json') {
          return new monacoJsonWorker();
        }
        return new monacoEditorWorker();
      }
    };

    if (!divElement) {
      throw new Error('divEl is undefined');
    }

    // Local: the config schema is fetched from the docs site for completions; an
    // offline build keeps validation without it (MERMAID_OFFLINE).
    monaco.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      enableSchemaRequest: !env.isOffline,
      schemas: env.isOffline
        ? []
        : [
            {
              fileMatch: ['config.json'],
              uri: `${env.docsUrl}/schemas/config.schema.json`
            }
          ]
    });

    initEditor(monaco);
    registerMermaidRename(
      monaco,
      async (code) => (await parse(code)).diagramType,
      diagramIds,
      notify
    );
    errorDebug();
    editor = monaco.editor.create(divElement, editorOptions);
    aiPromptManager.setEditor(editor);
    decorationsCollection = editor.createDecorationsCollection([]);
    // Local: the selection in the diagram marks its line here, a click here selects (codeLink.svelte.ts).
    const unlinkCode = linkCodeEditor(monaco, editor, mermaidModel);
    // Local: lets the icon picker insert `prefix:name` at the cursor.
    const unregisterInserter = registerEditorInserter(
      (text) => !!editor && insertAtCursor(editor, mermaidModel, text)
    );

    editor.onMouseDown((e) => {
      const isGutter = e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN;
      if (isGutter && e.target.position?.lineNumber === lastMouseLine && lastMouseLine > 0) {
        e.event.preventDefault();
        e.event.stopPropagation();
        toggleAIPopup(e.target.position.lineNumber);
      }
    });

    editor.onDidChangeModelContent(({ isFlush }) => {
      const newText = editor?.getValue();
      // Local (error recovery): an emptied editor is passed on too, so the notice says the
      // code is empty and offers the last valid state, rather than the old code living on
      // unseen (still drawn, still edited by the tools, and back after a reload).
      if (newText === undefined || currentText === newText || isFlush || isUpdatingFromState) {
        return;
      }
      currentText = newText;
      onUpdate(currentText);
    });

    editor.onMouseMove((e) => {
      if (!editor) return;
      if (showPopup) return;
      if (editor.getModel()?.id !== mermaidModel.id) return;

      lastMouseLine = e.target.position?.lineNumber ?? 0;
      renderAIPromptGutterGlyphIcon();
    });

    editor.onMouseLeave(() => {
      lastMouseLine = 0;
      renderAIPromptGutterGlyphIcon();
    });

    applyEditorTheme(mode.current);

    const resizeObserver = new ResizeObserver((entries) => {
      editor?.layout({
        height: entries[0].contentRect.height,
        width: entries[0].contentRect.width
      });
    });

    if (divElement.parentElement) {
      resizeObserver.observe(divElement);
    }

    renderAIPromptGutterGlyphIcon();

    return () => {
      unlinkCode();
      unregisterInserter();
      resizeObserver.disconnect();
      jsonModel.dispose();
      mermaidModel.dispose();
      aiPromptManager.destroy();
      editor?.dispose();
    };
  });

  $effect(() => {
    const { errorMarkers, editorMode, code, mermaid } = validatedState.current;
    if (!editor) {
      return;
    }

    const model = editorMode === 'code' ? mermaidModel : jsonModel;

    if (editor.getModel()?.id !== model.id) {
      editor.setModel(model);
      renderAIPromptGutterGlyphIcon();
    }

    // Clear decorations if not in 'code' mode, or if the model changes
    if (editorMode !== 'code' || editor.getModel()?.id !== mermaidModel.id) {
      decorationsCollection?.clear();
    }

    // Update editor text if it's different
    const newText = editorMode === 'code' ? code : mermaid;
    if (newText !== currentText) {
      isUpdatingFromState = true;
      try {
        editor.setScrollTop(0);
        editor.pushUndoStop();
        editor.executeEdits('updateCode', [
          {
            range: model.getFullModelRange(),
            text: newText
          }
        ]);
        editor.pushUndoStop();
        currentText = newText;
      } finally {
        isUpdatingFromState = false;
      }
      renderAIPromptGutterGlyphIcon();
    }

    // Display/clear errors
    monaco.editor.setModelMarkers(model, 'mermaid', errorMarkers);
  });
</script>

<div class="relative h-full grow overflow-hidden">
  <div bind:this={divElement} id="editor" class="h-full w-full"></div>
  <div bind:this={aiPromptPopupElement}>
    {#if env.isEnabledAiFeatures}
      <AIPromptPopup
        show={showPopup}
        bind:input
        onHeightChange={(height) => aiPromptManager.updateHeight(height)}
        onClose={closePopup}
        onTryFree={() => {
          logMermaidChartClick('vibeDiagramming');
          window.open(
            urls.current.mermaidChart({ medium: 'vibe_diagramming' }).save,
            '_blank',
            'noopener'
          );
          closePopup();
        }} />
    {/if}
  </div>
</div>

<style>
  /* Local: the line of what is selected in the diagram (codeLink.svelte.ts). */
  :global(.code-link-line) {
    background-color: color-mix(in srgb, var(--accent) 16%, transparent);
  }
  :global(.code-link-gutter) {
    background-color: var(--accent);
    width: 3px !important;
    margin-left: 3px;
  }

  :global(.suggestion-icon) {
    background-color: #e8eaf9;
    width: 20px !important;
    height: 20px !important;
    margin-left: 4px;
    background-image: url('/icons/use-chat.svg');
    background-size: 16px 16px;
    background-repeat: no-repeat;
    background-position: center;
    border-radius: 4px;
    cursor: pointer;
  }

  :global(#editor.mermaid-dark .suggestion-icon) {
    background-color: #2e4d6b;
    background-image: url('/icons/use-chat-dark.svg');
  }
</style>
