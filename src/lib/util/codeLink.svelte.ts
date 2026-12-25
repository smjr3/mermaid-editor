/**
 * Local: the diagram and the desktop code editor point at each other (codeLink.ts).
 *
 * - Selecting an object or arrow in the diagram marks the line it is written on (every
 *   selected item's line) and scrolls the first into view; the cursor and the focus
 *   stay where they are.
 * - A mouse click in the code (not typing, nor moving with the keys) points at what is
 *   written there: the diagram outlines it (`codePoint`, drawn by SelectionLayer). It is
 *   not selected, so the panel beside the diagram stays as it is while code is written
 *   (inserting an icon at the cursor needs the whole-diagram panel).
 *
 * Both only while the editor shows the code the lists were read from, so a line is
 * never marked in code that is being typed.
 */
import type * as Monaco from 'monaco-editor';
import { lineOfSelection, selectionAt, type Lists } from './codeLink';
import { selection, type Selected } from './selection.svelte';
import { selectionModel as model } from './selectionModel.svelte';

/** What the last click in the code is written for; unset by the next edit or selection. */
export const codePoint = $state<{ item: Selected | undefined }>({ item: undefined });

const lists = (): Lists => ({
  edges: model.edges?.items ?? [],
  kind: model.kind,
  objects: model.objects?.items ?? []
});

/** Links `editor` (showing `codeModel`) with the selection; returns the function that undoes it. */
export const linkCodeEditor = (
  monaco: typeof Monaco,
  editor: Monaco.editor.IStandaloneCodeEditor,
  codeModel: Monaco.editor.ITextModel
): (() => void) => {
  const marks = editor.createDecorationsCollection([]);
  // The editor's text with the code's line ends: on Windows the editor's own are CRLF.
  const shown = () =>
    codeModel.getValue(monaco.editor.EndOfLinePreference.LF) ===
    model.code.replaceAll('\r\n', '\n');
  let frame = 0;

  const mark = (items: Selected[], code: string) => {
    if (editor.getModel() !== codeModel || code !== model.code || !shown()) {
      marks.clear();
      return;
    }
    const from = lists();
    const found = items.flatMap((item) => {
      const line = lineOfSelection(code, from, item);
      return line === undefined || line >= codeModel.getLineCount() ? [] : [line + 1];
    });
    marks.set(
      found
        .filter((line, index) => found.indexOf(line) === index)
        .map((line) => ({
          options: {
            className: 'code-link-line',
            isWholeLine: true,
            linesDecorationsClassName: 'code-link-gutter'
          },
          range: new monaco.Range(line, 1, line, 1)
        }))
    );
    const primary = items.at(-1);
    const line = primary && lineOfSelection(code, from, primary);
    if (line !== undefined && !editor.hasTextFocus()) {
      editor.revealLineInCenterIfOutsideViewport(line + 1);
      // A long line may have been scrolled sideways: its start says what it is.
      editor.setScrollLeft(0);
    }
  };

  // After the editor has taken the new code (its own effect replaces the text).
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => mark([...selection.items], model.code));
  };
  const stop = $effect.root(() => {
    $effect(() => {
      void selection.items;
      void model.code;
      codePoint.item = undefined;
      schedule();
    });
  });
  // The text arrives after the selection when the editor has only just been made.
  const content = editor.onDidChangeModelContent(schedule);

  const listener = editor.onDidChangeCursorSelection((event) => {
    codePoint.item = undefined;
    if (event.source !== 'mouse' || !event.selection.isEmpty()) return;
    if (editor.getModel() !== codeModel || !shown()) return;
    codePoint.item = selectionAt(
      model.code,
      lists(),
      event.selection.positionLineNumber - 1,
      event.selection.positionColumn - 1
    );
  });
  const blur = editor.onDidBlurEditorText(() => (codePoint.item = undefined));

  return () => {
    cancelAnimationFrame(frame);
    stop();
    listener.dispose();
    blur.dispose();
    codePoint.item = undefined;
    content.dispose();
    marks.clear();
  };
};
