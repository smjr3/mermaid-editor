<script lang="ts">
  import { connectMode, stopConnect } from '$/components/canvas/connectMode.svelte';
  import {
    dragGesture,
    isTrackpadScroll,
    panCursor,
    panMode,
    stopPanMode,
    type DragGesture
  } from '$/components/canvas/panMode.svelte';
  import InlineRename from '$/components/canvas/InlineRename.svelte';
  import DiagramContextMenu from '$/components/DiagramContextMenu.svelte';
  import { TID } from '$/constants';
  import { t } from '$/i18n';
  import {
    boxBetween,
    containing,
    pickTarget,
    within,
    type Box,
    type PickElement
  } from '$/util/diagramPick';
  import {
    clearSelection,
    isSelected,
    requestRename,
    sameSelection,
    select,
    selection,
    selectionKey,
    selectMany,
    startConnect,
    toggleSelect,
    type Selected
  } from '$/util/selection.svelte';
  import { chartFields, setChartFields } from '$/util/chartEdit';
  import { codePoint } from '$/util/codeLink.svelte';
  import { flowNodeDetails, serviceDetails } from '$/util/diagramModify';
  import { reorderBy, reorderSteps } from '$/util/dragMove';
  import { groupParent } from '$/util/groupMove';
  import { siblings } from '$/util/reorder';
  import { canConnect } from '$/util/selectionActions';
  import { allSelectable, commandByKey } from '$/util/selectionCommands';
  import {
    clipCommand,
    historyCommand,
    isTypingTarget,
    keyCommand,
    selectAllCommand,
    zoomCommand
  } from '$/util/selectionKeys';
  import { selectionModel as model } from '$/util/selectionModel.svelte';
  import type { EditObject } from '$/util/diagramModify';
  import { insertShape } from '$/util/insertActions';
  import type { PanZoomState } from '$/util/panZoom';
  import { inputState } from '$/util/state.svelte';
  import { settledState } from '$/util/settledState.svelte';
  import { untrack } from 'svelte';
  import { codeHistory } from '$/util/undoStack.svelte';

  // Local: "click the diagram, then change it". Sits over the diagram in the view
  // pane: a click on a drawn object or arrow selects it (diagramPick.ts), an outline
  // marks it (the inspector beside the diagram shows what it is and changes it), a right
  // click opens a menu, a double click renames (over the object, InlineRename.svelte) or,
  // on the empty canvas of a flowchart, adds a shape, and the keys of selectionKeys.ts act
  // on it. A drag that starts on a shape of a flowchart, swimlane or architecture diagram
  // moves it: into the lane or group it is dropped in, or to another place in its row;
  // a quadrant chart's point gets the coordinates it is dropped at (dragMove.ts; a label over the picture says which before the button is let go,
  // Escape cancels). Several items: Ctrl/⌘+click adds one or takes it out; a plain drag that starts on
  // the empty canvas draws a rubber band and selects every object and arrow drawn wholly
  // inside it (with Ctrl/⌘ held it adds them); Ctrl/⌘+A selects everything. The mouse
  // moves the picture with the middle button, with Space held, or while the 移動 button of
  // the zoom controls is pressed (panMode.svelte.ts; the pans go to `panZoomState`);
  // svg-pan-zoom's own mouse pan never sees a mouse press here, touch keeps its gestures.
  // Every selected item gets
  // an outline, the primary one marked `data-primary`. While an arrow is being drawn (the add bar's 矢印, "ここから矢印を引く") a banner says
  // which shape to click next. Drawn as an overlay so the SVG itself (which PNG and SVG
  // export read) is never touched. Clicks on anything marked `data-selection-ui` (the
  // menu, the banner, the add bar's popovers, the inspector's fields) are not clicks on
  // the diagram: they neither select nor clear, and do not apply an open rename.
  // A node just added (selectionModel's `added`) is brought into view once drawn, through
  // the view's `panZoomState`.
  let { host, panZoomState }: { host: HTMLElement | undefined; panZoomState?: PanZoomState } =
    $props();

  // The lists for the last valid code.
  $effect(() => {
    const { code, error } = settledState.current;
    if (error) return;
    void model.sync(code);
  });

  const svgOf = () => host?.querySelector<SVGSVGElement>('#view svg') ?? undefined;

  // The svg's id, which prefixes the ids of the drawn objects.
  const svgId = (element: Element) =>
    (element instanceof SVGElement ? element.ownerSVGElement?.id : undefined) ?? '';

  const describe = (element: Element): PickElement => {
    const id = element.id;
    const cls = element.getAttribute('class') ?? '';
    // A gantt bar's name is in `<id>-text`; a sequence message's text sits before its
    // line, an actor's name after its box.
    const named = id ? document.getElementById(`${id}-text`) : null;
    const message = /\bmessageLine/.test(cls);
    const before = message ? element.previousElementSibling : null;
    const after =
      /^rect$/i.test(element.tagName) && /\bactor\b/.test(cls) ? element.nextElementSibling : null;
    // A C4 relationship: a bare <line> followed by its <text>.
    const tag = element.tagName.toLowerCase();
    const next = element.nextElementSibling;
    const previous = element.previousElementSibling;
    const c4Text =
      model.kind !== 'c4' || cls || element.closest(`[id^="${svgId(element)}-"]`)
        ? undefined
        : tag === 'line' && next?.tagName.toLowerCase() === 'text'
          ? (next.textContent ?? '')
          : tag === 'text' && previous?.tagName.toLowerCase() === 'line'
            ? (element.textContent ?? '')
            : undefined;
    // Message lines in drawing order, when there are as many as the arrows listed.
    const lines = message
      ? [...(element.closest('svg')?.querySelectorAll('[class*="messageLine"]') ?? [])]
      : [];
    return {
      childId: element.querySelector('[id]')?.id,
      cls,
      dataId: element.getAttribute('data-id'),
      edgeText: message ? (before?.textContent ?? '') : c4Text,
      id,
      order:
        lines.length === (model.edges?.items.length ?? -1) ? lines.indexOf(element) : undefined,
      text: (named ?? before ?? after ?? element).textContent ?? ''
    };
  };

  const context = (svg: SVGSVGElement) =>
    model.kind
      ? {
          code: model.code,
          edges: model.edges?.items ?? [],
          kind: model.kind,
          objects: model.objects?.items ?? [],
          svgId: svg.id
        }
      : undefined;

  /**
   * What is near a click that hit nothing selectable: an arrow within a few pixels (lines
   * are thin), else the smallest lane or group around it (an architecture group's box
   * has no fill, so the click lands on the canvas).
   */
  const pickNear = (
    svg: SVGSVGElement,
    x: number,
    y: number,
    groups = true
  ): Selected | undefined => {
    const ctx = context(svg);
    if (!ctx) return undefined;
    for (const shape of svg.querySelectorAll<SVGGeometryElement>('path, line, polyline')) {
      const picked = pickTarget([describe(shape)], ctx);
      const matrix = shape.getScreenCTM();
      if (picked?.type !== 'edge' || !matrix) continue;
      const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
      const width = shape.style.strokeWidth;
      shape.style.strokeWidth = `${12 / Math.max(Math.abs(matrix.a), 0.01)}px`;
      const hit = shape.isPointInStroke(point);
      shape.style.strokeWidth = width;
      if (hit) return picked;
    }
    if (!groups) return undefined;
    const around = [...svg.querySelectorAll('g.cluster, rect[id*="-group-"]')];
    for (const index of containing(
      around.map((group) => group.getBoundingClientRect()),
      x,
      y
    )) {
      const picked = pickTarget([describe(around[index])], ctx);
      if (picked) return picked;
    }
    return undefined;
  };

  /**
   * The object or arrow under an event's target, or near the click. Without `groups`, the
   * lane or group merely around the point does not count: a drag inside one draws the
   * band (a click still selects the group).
   */
  const pickAt = (
    target: EventTarget | null,
    at?: MouseEvent,
    groups = true
  ): Selected | undefined => {
    const svg = svgOf();
    if (!svg || !(target instanceof Element) || !svg.contains(target)) return undefined;
    const ctx = context(svg);
    if (!ctx) return undefined;
    const direct = pickPath(target, ctx);
    return direct ?? (at ? pickNear(svg, at.clientX, at.clientY, groups) : undefined);
  };

  const pickPath = (
    target: Element,
    ctx: NonNullable<ReturnType<typeof context>>
  ): Selected | undefined => {
    const path: PickElement[] = [];
    const svg = svgOf();
    for (
      let element: Element | null = target;
      element && element !== svg;
      element = element.parentElement
    ) {
      path.push(describe(element));
    }
    return pickTarget(path, ctx);
  };

  /** The drawn element of the selection (re-found after every render). */
  const findElement = (selected: Selected): Element | undefined => {
    const svg = svgOf();
    const ctx = svg && context(svg);
    if (!svg || !ctx) return undefined;
    // Elements with an id, and the labels and actor boxes that are recognised by their text.
    const candidates = [
      ...svg.querySelectorAll(
        '[id], [data-id], .edgeLabel, .messageText, rect.actor, text.actor, line, [class*="messageLine"], g.data-point'
      )
    ];
    const preferred =
      selected.type === 'edge'
        ? (element: Element) => /^(?:path|line)$/i.test(element.tagName)
        : (element: Element) => /^g$/i.test(element.tagName);
    const matches = (element: Element) =>
      sameSelection(pickTarget([describe(element)], ctx), selected);
    return candidates.find((e) => preferred(e) && matches(e)) ?? candidates.find(matches);
  };

  // Where the selected items are drawn, relative to the host, by their key; followed
  // every frame while something is selected, so panning, zooming and re-rendering keep
  // the outlines on them.
  let boxes = $state<Record<string, Box>>({});
  $effect(() => {
    const items = selection.items;
    // Read so a new render or list re-finds the elements.
    void model.objects;
    void model.edges;
    if (items.length === 0 || !host) {
      boxes = {};
      return;
    }
    untrack(() => {
      // An item still selected keeps its place after a render; a new one starts unplaced.
      // A node just added (its rename already open) keeps the outline where it was until
      // the new node is drawn.
      const kept: Record<string, Box> = {};
      for (const item of items) {
        const key = selectionKey(item);
        if (boxes[key]) kept[key] = boxes[key];
      }
      const previous = Object.values(boxes)[0];
      if (Object.keys(kept).length === 0 && selection.renaming && items.length === 1 && previous) {
        kept[selectionKey(items[0])] = previous;
      }
      boxes = kept;
    });
    const elements: Record<string, Element | undefined> = {};
    let frame = 0;
    const follow = () => {
      const hostRect = host?.getBoundingClientRect();
      const next = { ...boxes };
      let changed = false;
      for (const item of items) {
        const key = selectionKey(item);
        let element = elements[key];
        if (!element?.isConnected) {
          element = findElement(item);
          elements[key] = element;
        }
        const rect = element?.getBoundingClientRect();
        // Gone for a moment (the diagram is re-rendering): it stays where it was; a
        // selection the code no longer has is cleared by the model.
        if (!rect || !hostRect || (rect.width === 0 && rect.height === 0)) continue;
        const box = {
          height: rect.height,
          left: rect.left - hostRect.left,
          top: rect.top - hostRect.top,
          width: rect.width
        };
        const old = next[key];
        if (
          !old ||
          Math.abs(old.left - box.left) > 0.5 ||
          Math.abs(old.top - box.top) > 0.5 ||
          Math.abs(old.width - box.width) > 0.5 ||
          Math.abs(old.height - box.height) > 0.5
        ) {
          next[key] = box;
          changed = true;
        }
      }
      if (changed) boxes = next;
      frame = requestAnimationFrame(follow);
    };
    // Not called here: what it reads must not become this effect's dependencies.
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  });

  // The rubber band (a plain drag on the empty canvas), relative to the host while it is drawn.
  let band = $state<Box | undefined>();
  // A mouse pan is under way (the cursor closes).
  let panning = $state(false);
  // What the mouse is over (not a lane or box: those would light up all the time): a faint
  // outline says it can be clicked, the cursor that it can be dragged, and a shape that an
  // arrow can start from gets two small handles to drag one out of (below).
  let hover = $state<
    { item: Selected; box: Box; connectable: boolean; movable: boolean } | undefined
  >();
  // What the last click in the code is written for (codeLink.svelte.ts): outlined, not selected.
  let pointed = $state<Box | undefined>();
  $effect(() => {
    const item = codePoint.item;
    const rect = item && !isSelected(item) ? findElement(item)?.getBoundingClientRect() : undefined;
    const hostRect = host?.getBoundingClientRect();
    pointed = rect &&
      hostRect && {
        height: rect.height,
        left: rect.left - hostRect.left,
        top: rect.top - hostRect.top,
        width: rect.width
      };
  });
  // An arrow being drawn (a drag from a handle, or "ここから矢印" waiting for its target):
  // a line from the shape it starts at to the pointer, and the shape it would end at.
  let guide = $state<{ x1: number; y1: number; x2: number; y2: number } | undefined>();
  let connectTarget = $state<Box | undefined>();
  let handleDrag = $state(false);
  $effect(() => {
    if (!selection.connectFrom && !handleDrag) {
      guide = undefined;
      connectTarget = undefined;
    }
  });
  // A shape is being dragged (dragMove.ts): its outline where it would go, what the drop
  // would do, and the lane or group it would land in, relative to the host.
  let moving = $state<{ ghost: Box; hint: string; ok: boolean; target?: Box } | undefined>();

  /**
   * A drop: into a lane or group ('' none), `steps` places along the row, or a quadrant
   * chart's point to new coordinates.
   */
  type DropPlan =
    | { kind: 'lane'; lane: string; box?: Box }
    | { kind: 'reorder'; steps: number }
    | { kind: 'point'; x: string; y: string };

  /** The shape a drag starting on `picked` would move, when it is one that can move. */
  const movableShape = (picked: Selected | undefined): string | undefined => {
    if (picked?.type !== 'node') return undefined;
    if (selection.connectFrom || connectMode.pickingStart) return undefined;
    const object = model.objects?.items.find(({ id }) => id === picked.id);
    if (!object) return undefined;
    // A quadrant chart's point (not an axis or a quadrant's name): it has coordinates.
    if (model.kind === 'quadrant') {
      const fields = chartFields(inputState.code, 'quadrant', object);
      return fields?.some(({ key }) => key === 'x') ? object.id : undefined;
    }
    if (model.kind !== 'flowchart' && model.kind !== 'architecture') return undefined;
    // A box moves too, into another box or out of every one (groupMove.ts): not a
    // swimlane's lane, nor a box written without an id.
    if (object.group && groupParent(inputState.code, model.kind, object.id) === undefined) {
      return undefined;
    }
    return object.id;
  };

  /** The coordinates (0–1, two decimals) of a point (client coordinates) in a quadrant chart. */
  const quadrantAt = (x: number, y: number): { x: string; y: string } | undefined => {
    const rects = [...(svgOf()?.querySelectorAll('g.quadrants rect') ?? [])].map((rect) =>
      rect.getBoundingClientRect()
    );
    if (rects.length === 0) return undefined;
    const left = Math.min(...rects.map((r) => r.left));
    const right = Math.max(...rects.map((r) => r.right));
    const top = Math.min(...rects.map((r) => r.top));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    if (right <= left || bottom <= top) return undefined;
    const unit = (value: number) => String(Math.round(Math.min(1, Math.max(0, value)) * 100) / 100);
    return { x: unit((x - left) / (right - left)), y: unit((bottom - y) / (bottom - top)) };
  };

  /** The lane or group a shape is in ('' none). */
  const laneOfShape = (id: string): string => {
    const object = model.objects?.items.find((item) => item.id === id);
    if (object?.group && model.kind) return groupParent(inputState.code, model.kind, id) ?? '';
    return (
      (model.kind === 'architecture'
        ? serviceDetails(inputState.code, id)?.group
        : flowNodeDetails(inputState.code, id).lane) ?? ''
    );
  };

  /**
   * The smallest lane or group drawn around a point (client coordinates), with its box;
   * '' outside every one; undefined off the diagram.
   */
  const laneAt = (
    x: number,
    y: number,
    except?: Set<string>
  ): { id: string; rect?: DOMRect } | undefined => {
    const svg = svgOf();
    const ctx = svg && context(svg);
    if (!svg || !ctx) return undefined;
    const outer = svg.getBoundingClientRect();
    if (x < outer.left || x > outer.right || y < outer.top || y > outer.bottom) return undefined;
    const around = [...svg.querySelectorAll('g.cluster, rect[id*="-group-"]')];
    const rects = around.map((group) => group.getBoundingClientRect());
    for (const index of containing(rects, x, y)) {
      const picked = pickTarget([describe(around[index])], ctx);
      if (picked?.type !== 'node' || except?.has(picked.id)) continue;
      if (model.objects?.items.some(({ group, id }) => group && id === picked.id)) {
        return { id: picked.id, rect: rects[index] };
      }
    }
    return { id: '' };
  };

  // The cursor over the diagram: a hand while a pan gesture is available or under way.
  $effect(() => {
    const view = host?.querySelector<HTMLElement>('#view');
    if (!view) return;
    view.style.cursor =
      panCursor({ dragging: panning, mode: panMode.on, space: panMode.space }) ||
      (selection.connectFrom || connectMode.pickingStart || handleDrag
        ? 'crosshair'
        : moving
          ? 'grabbing'
          : hover
            ? hover.movable
              ? 'grab'
              : 'pointer'
            : '');
    return () => {
      view.style.cursor = '';
    };
  });

  /** Every object and arrow drawn wholly inside `area` (client coordinates). */
  const insideBand = (area: Box): Selected[] => {
    const svg = svgOf();
    const ctx = svg && context(svg);
    if (!svg || !ctx) return [];
    const picked: Selected[] = [];
    const candidates = svg.querySelectorAll(
      'g[id], g[data-id], g.cluster, g.data-point, path, line, rect.actor, [class*="messageLine"]'
    );
    for (const element of candidates) {
      const tag = element.tagName.toLowerCase();
      const found = pickTarget([describe(element)], ctx);
      if (!found) continue;
      // A node by its group, an arrow by its line, so the box is the drawn one's.
      if (found.type === 'edge' ? tag === 'g' : tag !== 'g') continue;
      if (picked.some((item) => sameSelection(item, found))) continue;
      const rect = element.getBoundingClientRect();
      if (
        within({ height: rect.height, left: rect.left, top: rect.top, width: rect.width }, area)
      ) {
        picked.push(found);
      }
    }
    return picked;
  };

  // A node just added may be drawn outside the part of the diagram on screen (zoomed in,
  // panned away): once it is drawn and the redraw has settled (its box unchanged for a
  // few frames, after the view restored its pan and zoom), the view pans — at the same
  // zoom unless the node is bigger than the canvas — so it is fully visible. Nothing
  // moves when it already is; nothing happens for a type whose drawing has no ids to
  // find it by, nor once the selection has moved on.
  $effect(() => {
    const session = selection.revealSession;
    const view = panZoomState;
    if (!session || !host || !view) return;
    const target = untrack(() => selection.current);
    if (!target) return;
    const until = performance.now() + 8000;
    let element: Element | undefined;
    let last: DOMRect | undefined;
    let steady = 0;
    let frame = 0;
    const tick = () => {
      if (!sameSelection(selection.current, target) || performance.now() > until) return;
      if (!element?.isConnected) {
        element = findElement(target);
        last = undefined;
      }
      const rect = element?.getBoundingClientRect();
      const canvas = host?.querySelector('#view')?.getBoundingClientRect();
      if (rect && canvas && (rect.width > 0 || rect.height > 0)) {
        const same =
          last &&
          Math.abs(last.left - rect.left) < 0.5 &&
          Math.abs(last.top - rect.top) < 0.5 &&
          Math.abs(last.width - rect.width) < 0.5 &&
          Math.abs(last.height - rect.height) < 0.5;
        steady = same ? steady + 1 : 0;
        last = rect;
        if (steady >= 2) {
          view.reveal(rect, canvas);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  // The right-click menu: on an object or arrow, or on the empty canvas.
  // A double click on the empty canvas of a flowchart or swimlane diagram adds a shape
  // (alone), and one inside a lane or group, below the band its name is drawn in, adds it
  // to that lane — the add bar's 処理 (insertActions.ts), named at once over the diagram.
  const addsShapeAt = (picked: Selected | undefined, event: MouseEvent): boolean => {
    if (model.kind !== 'flowchart' || !svgOf()) return false;
    const target = event.target;
    if (!(target instanceof Element) || !host?.querySelector('#view')?.contains(target)) {
      return false;
    }
    let lane: EditObject | undefined;
    if (picked) {
      if (picked.type !== 'node') return false;
      const object = model.objects?.items.find(({ id }) => id === picked.id);
      if (!object?.group) return false;
      const rect = findElement(picked)?.getBoundingClientRect();
      if (!rect || event.clientY - rect.top < 36) return false;
      lane = object;
    }
    clearSelection();
    void model.insert(insertShape(inputState.code, 'rect', t('canvas.defaultProcess'), lane));
    return true;
  };

  let menu = $state<{ x: number; y: number; target: 'selection' | 'canvas' } | undefined>();

  const inOwnUi = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest('[data-selection-ui]');

  // Clicks: a drag that panned the diagram or drew the band is not a click.
  let downAt: { x: number; y: number } | undefined;
  $effect(() => {
    const element = host;
    if (!element) return;
    const onView = (target: EventTarget | null) =>
      !inOwnUi(target) &&
      target instanceof Element &&
      !!element.querySelector('#view')?.contains(target);
    const fromMouse = (event: PointerEvent | MouseEvent) =>
      !('pointerType' in event) || event.pointerType === 'mouse';
    const onDown = (event: PointerEvent) => {
      codePoint.item = undefined;
      downAt = { x: event.clientX, y: event.clientY };
      // The touch pan listens to pointer events (hammer.js inside svg-pan-zoom): a mouse
      // press must not reach it, the mouse's drags are decided below. Not prevented, so
      // the mouse events (and the click) follow.
      if (fromMouse(event) && onView(event.target)) event.stopPropagation();
      // The diagram's pan/zoom keeps focus where it is, so the rename field would
      // not notice the click: apply what was typed before the click selects anything.
      if (selection.renaming && !inOwnUi(event.target)) void model.commitDraft();
    };
    const onClick = (event: MouseEvent) => {
      if (inOwnUi(event.target)) return;
      menu = undefined;
      if (downAt && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 5) return;
      const svg = svgOf();
      if (
        !(event.target instanceof Element) ||
        !element.querySelector('#view')?.contains(event.target)
      ) {
        return;
      }
      const picked = pickAt(event.target, event);
      if (picked?.type === 'node' && selection.connectFrom) {
        void model.connectTo(picked.id);
        return;
      }
      // The add bar's 矢印 with nothing selected: this shape is where the arrow starts.
      if (connectMode.pickingStart && picked?.type === 'node') {
        const object = model.objects?.items.find(({ id }) => id === picked.id);
        if (!canConnect(model.kind, object)) return;
        connectMode.pickingStart = false;
        select(picked);
        startConnect();
        return;
      }
      // Ctrl/⌘+click: one more, or one less; on the empty canvas nothing changes.
      if (event.ctrlKey || event.metaKey) {
        if (picked) toggleSelect(picked);
        return;
      }
      if (picked) select(picked);
      else if (svg) clearSelection();
    };
    // The mouse's drags (panMode.svelte.ts): a plain left drag from the empty canvas is
    // the rubber band, the middle button / Space / 移動 move the picture, a drag from an
    // object does nothing (the click selects it). Every mouse press on the diagram is
    // stopped in the capture phase, so svg-pan-zoom's own mousedown on the <svg> never
    // starts its pan; the click that follows a drag is ignored by `onClick` (it moved).
    let drag:
      | {
          kind: DragGesture;
          from: { x: number; y: number };
          last: { x: number; y: number };
          /** The shape a 'move' drag carries, where it was drawn, its row and lane. */
          shape?: {
            id: string;
            box?: DOMRect;
            lane: string;
            /** A dragged box: itself and what is inside it, which it cannot be dropped into. */
            closed?: Set<string>;
            row?: string[];
            plan?: DropPlan;
          };
        }
      | undefined;

    /** What dropping the dragged shape at a point would do (dragMove.ts). */
    const planDrop = (x: number, y: number): DropPlan | undefined => {
      const shape = drag?.shape;
      if (!shape) return undefined;
      if (model.kind === 'quadrant') {
        const at = quadrantAt(x, y);
        return at && { kind: 'point', ...at };
      }
      const hostRect = element.getBoundingClientRect();
      const lanes = model.objects?.items.some(({ group }) => group);
      // A dragged box is not dropped into itself or a box inside it: what is around those counts.
      const over = laneAt(x, y, shape.closed);
      if (lanes && over && over.id !== shape.lane && commandByKey('moveToLane').appliesTo(model)) {
        const rect = over.rect;
        return {
          box: rect && {
            height: rect.height,
            left: rect.left - hostRect.left,
            top: rect.top - hostRect.top,
            width: rect.width
          },
          kind: 'lane',
          lane: over.id
        };
      }
      if (!shape.row || selection.items.length !== 1) return undefined;
      // Where the row is drawn now (a plain lookup, read once per mouse move).
      const boxes = new Map(
        shape.row.flatMap((id): [string, Box][] => {
          const rect = findElement({ id, type: 'node' })?.getBoundingClientRect();
          return rect
            ? [[id, { height: rect.height, left: rect.left, top: rect.top, width: rect.width }]]
            : [];
        })
      );
      const steps = reorderSteps(shape.row, boxes, shape.id, { x, y });
      return steps ? { kind: 'reorder', steps } : undefined;
    };

    const showMove = (to: { x: number; y: number }) => {
      const shape = drag?.shape;
      if (!drag || !shape) return;
      const hostRect = element.getBoundingClientRect();
      const box = shape.box;
      const plan = planDrop(to.x, to.y);
      shape.plan = plan;
      const service = model.kind === 'architecture';
      const name = (id: string) => {
        const object = model.objects?.items.find((item) => item.id === id);
        return object?.label || id;
      };
      const hint = !plan
        ? t('canvas.dragNone')
        : plan.kind === 'point'
          ? t('canvas.dragPoint', { x: plan.x, y: plan.y })
          : plan.kind === 'reorder'
            ? t('canvas.dragReorder')
            : plan.lane
              ? t('canvas.dragToLane', { name: name(plan.lane) })
              : t(service ? 'canvas.dragOutGroup' : 'canvas.dragOut');
      moving = {
        ghost: box
          ? {
              height: box.height,
              left: box.left - hostRect.left + to.x - drag.from.x,
              top: box.top - hostRect.top + to.y - drag.from.y,
              width: box.width
            }
          : { height: 0, left: to.x - hostRect.left, top: to.y - hostRect.top, width: 0 },
        hint,
        ok: !!plan,
        target: plan?.kind === 'lane' ? plan.box : undefined
      };
    };

    const drop = async (plan: DropPlan | undefined, id: string) => {
      if (!plan) return;
      if (plan.kind === 'lane') {
        await commandByKey('moveToLane').run(model, plan.lane);
        return;
      }
      if (plan.kind === 'point') {
        const { x, y } = plan;
        await model.applyToAll((text, { object }) =>
          object?.id === id ? setChartFields(text, 'quadrant', object, { x, y }) : undefined
        );
        return;
      }
      const from = inputState.code;
      const result = await reorderBy(from, 'flowchart', id, plan.steps);
      if (!result) {
        model.warn('edit.breaks');
        return;
      }
      await model.applyToAll((text) => (text === from ? result.code : undefined));
    };
    const bandArea = () => {
      if (!drag || !band) return undefined;
      const rect = element.getBoundingClientRect();
      return { ...band, left: band.left + rect.left, top: band.top + rect.top };
    };
    const onDragMove = (event: MouseEvent) => {
      if (!drag) return;
      const to = { x: event.clientX, y: event.clientY };
      if (drag.kind === 'pan') {
        panZoomState?.panBy({ x: to.x - drag.last.x, y: to.y - drag.last.y });
        drag.last = to;
        panning = true;
        return;
      }
      if (drag.kind === 'move') {
        if (!moving && Math.hypot(to.x - drag.from.x, to.y - drag.from.y) < 4) return;
        // The shape dragged is the one the drop acts on (with the others selected, for a lane).
        const shape = drag.shape;
        if (shape && !moving && !isSelected({ id: shape.id, type: 'node' })) {
          select({ id: shape.id, type: 'node' });
        }
        showMove(to);
        return;
      }
      const rect = element.getBoundingClientRect();
      if (!band && Math.hypot(to.x - drag.from.x, to.y - drag.from.y) < 4) return;
      const area = boxBetween(drag.from, to);
      band = { ...area, left: area.left - rect.left, top: area.top - rect.top };
    };
    const endDrag = () => {
      window.removeEventListener('mousemove', onDragMove);
      window.removeEventListener('mouseup', onDragUp);
      window.removeEventListener('blur', endDrag);
      window.removeEventListener('keydown', onDragKey, true);
      drag = undefined;
      band = undefined;
      moving = undefined;
      panning = false;
    };
    // Escape while a shape is dragged puts it back.
    const onDragKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || drag?.kind !== 'move') return;
      event.preventDefault();
      event.stopPropagation();
      endDrag();
    };
    const onDragUp = (event: MouseEvent) => {
      if (drag?.kind === 'move') {
        const shape = drag.shape;
        const dropped = moving !== undefined;
        if (shape && dropped) showMove({ x: event.clientX, y: event.clientY });
        const plan = shape?.plan;
        endDrag();
        window.getSelection()?.removeAllRanges();
        if (shape && dropped) void drop(plan, shape.id);
        return;
      }
      const area = bandArea();
      const add = event.ctrlKey || event.metaKey;
      endDrag();
      // The drag may have highlighted text in the drawing.
      window.getSelection()?.removeAllRanges();
      if (!area) return;
      const found = insideBand(area);
      // Plain: what lies inside is the selection; with Ctrl/⌘ it joins what was selected.
      if (add) {
        if (found.length > 0) selectMany([...selection.items, ...found]);
      } else if (found.length > 0) selectMany(found);
      else clearSelection();
    };
    const onMouseDown = (event: MouseEvent) => {
      if (!fromMouse(event) || !onView(event.target)) return;
      // Neither svg-pan-zoom's mouse pan nor anything else in the drawing.
      event.stopPropagation();
      if (drag) return;
      const picked = pickAt(event.target, event, false);
      const shapeId = movableShape(picked);
      const kind = dragGesture({
        button: event.button,
        mode: panMode.on,
        movable: shapeId !== undefined,
        onObject: picked !== undefined,
        space: panMode.space
      });
      if (kind === 'none') return;
      // The middle button would otherwise start the browser's auto-scroll. A left press
      // is not prevented: its default moves focus out of a field or the code editor, as a
      // plain click on the diagram does, so the keys that follow are the selection's.
      if (event.button === 1) event.preventDefault();
      const at = { x: event.clientX, y: event.clientY };
      hover = undefined;
      drag = { from: at, kind, last: at };
      if (kind === 'move' && shapeId !== undefined) {
        const shape: NonNullable<NonNullable<typeof drag>['shape']> = {
          box: findElement({ id: shapeId, type: 'node' })?.getBoundingClientRect(),
          id: shapeId,
          lane: laneOfShape(shapeId)
        };
        const dragged = model.objects?.items.find(({ id }) => id === shapeId);
        if (dragged?.group) shape.closed = new Set([shapeId, ...(dragged.members ?? [])]);
        drag.shape = shape;
        // The row it can be reordered in (flowcharts only; reorder.ts), ready by the drop.
        if (model.kind === 'flowchart' && !dragged?.group) {
          void siblings(inputState.code, 'flowchart', shapeId).then((row) => {
            shape.row = row;
          });
        }
        window.addEventListener('keydown', onDragKey, true);
      }
      window.addEventListener('mousemove', onDragMove);
      window.addEventListener('mouseup', onDragUp);
      window.addEventListener('blur', endDrag);
    };
    // ---- Hover, and the arrow being drawn ----
    const relative = (rect: DOMRect): Box => {
      const hostRect = element.getBoundingClientRect();
      return {
        height: rect.height,
        left: rect.left - hostRect.left,
        top: rect.top - hostRect.top,
        width: rect.width
      };
    };
    const connectableNode = (picked: Selected | undefined, not?: string): string | undefined => {
      if (picked?.type !== 'node' || picked.id === not) return undefined;
      const object = model.objects?.items.find(({ id }) => id === picked.id);
      return canConnect(model.kind, object) ? picked.id : undefined;
    };
    /** The line from the shape `from` to the pointer, and the shape under the pointer. */
    const showGuide = (from: string, event: MouseEvent): string | undefined => {
      const start = findElement({ id: from, type: 'node' })?.getBoundingClientRect();
      if (!start) return undefined;
      const hostRect = element.getBoundingClientRect();
      guide = {
        x1: start.left + start.width / 2 - hostRect.left,
        x2: event.clientX - hostRect.left,
        y1: start.top + start.height / 2 - hostRect.top,
        y2: event.clientY - hostRect.top
      };
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const to =
        under && onView(under) ? connectableNode(pickAt(under, event, false), from) : undefined;
      const rect = to ? findElement({ id: to, type: 'node' })?.getBoundingClientRect() : undefined;
      connectTarget = rect && relative(rect);
      return to;
    };
    let hoverFrame = 0;
    let hoverElement: Element | undefined;
    const onHover = (event: MouseEvent) => {
      cancelAnimationFrame(hoverFrame);
      hoverFrame = requestAnimationFrame(() => {
        if (handleDrag) return;
        if (selection.connectFrom) {
          hover = undefined;
          showGuide(selection.connectFrom, event);
          return;
        }
        // Over a handle of the hovered shape: it stays.
        if (event.target instanceof Element && event.target.closest('[data-connect-handle]')) {
          return;
        }
        if (drag || menu || selection.renaming || !fromMouse(event) || !onView(event.target)) {
          hover = undefined;
          return;
        }
        const picked = pickAt(event.target, event, false);
        const object =
          picked?.type === 'node'
            ? model.objects?.items.find(({ id }) => id === picked.id)
            : undefined;
        if (!picked || object?.group) {
          hover = undefined;
          return;
        }
        if (!hover || !sameSelection(hover.item, picked) || !hoverElement?.isConnected) {
          hoverElement = findElement(picked);
        }
        const rect = hoverElement?.getBoundingClientRect();
        hover = rect && {
          box: relative(rect),
          connectable: connectableNode(picked) !== undefined && !connectMode.pickingStart,
          item: picked,
          movable: movableShape(picked) !== undefined
        };
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(hoverFrame);
      if (!handleDrag) hover = undefined;
    };
    // A press on a handle: dragged to another shape it draws the arrow there; let go
    // where it was pressed, the next shape clicked is the target ("ここから矢印").
    const onHandleDown = (event: MouseEvent) => {
      const handle =
        event.target instanceof Element ? event.target.closest('[data-connect-handle]') : null;
      const from = hover?.item.type === 'node' ? hover.item.id : undefined;
      if (!handle || event.button !== 0 || !from) return;
      event.preventDefault();
      event.stopPropagation();
      const at = { x: event.clientX, y: event.clientY };
      let to: string | undefined;
      let dragged = false;
      handleDrag = true;
      hover = undefined;
      const finish = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('blur', finish);
        handleDrag = false;
      };
      const onMove = (move: MouseEvent) => {
        if (!dragged && Math.hypot(move.clientX - at.x, move.clientY - at.y) < 4) return;
        dragged = true;
        to = showGuide(from, move);
      };
      const onKey = (key: KeyboardEvent) => {
        if (key.key !== 'Escape') return;
        key.preventDefault();
        key.stopPropagation();
        finish();
      };
      const onUp = () => {
        finish();
        window.getSelection()?.removeAllRanges();
        if (dragged && !to) return;
        select({ id: from, type: 'node' });
        startConnect();
        if (to) void model.connectTo(to);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('blur', finish);
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (inOwnUi(event.target)) return;
      const picked = pickAt(event.target, event);
      // On the empty canvas, or inside a lane / group below its name: a new shape there,
      // its name open for typing (flowcharts and swimlanes, as the add bar's 処理).
      if (addsShapeAt(picked, event)) {
        event.stopPropagation();
        event.preventDefault();
        return;
      }
      if (!picked) return;
      // Not svg-pan-zoom's zoom: a double click on an object renames it.
      event.stopPropagation();
      event.preventDefault();
      select(picked);
      requestRename();
    };
    const onContextMenu = (event: MouseEvent) => {
      if (inOwnUi(event.target)) return;
      if (
        !(event.target instanceof Element) ||
        !element.querySelector('#view')?.contains(event.target)
      ) {
        return;
      }
      event.preventDefault();
      const picked = pickAt(event.target, event);
      // On one of several selected items the menu acts on them all.
      if (picked) {
        if (!isSelected(picked)) select(picked);
      } else clearSelection();
      const rect = element.getBoundingClientRect();
      menu = {
        target: picked ? 'selection' : 'canvas',
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      };
    };
    // A trackpad's two-finger scroll moves the picture; a mouse wheel and a pinch zoom it
    // (svg-pan-zoom's own wheel handler, which this keeps the scroll from).
    const onWheel = (event: WheelEvent) => {
      codePoint.item = undefined;
      // The picture moves under the pointer: what was under it no longer is.
      hover = undefined;
      if (!onView(event.target) || !panZoomState) return;
      const legacy = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
      if (
        !isTrackpadScroll({
          ctrlKey: event.ctrlKey || event.metaKey,
          deltaMode: event.deltaMode,
          deltaY: event.deltaY,
          wheelDeltaY: legacy
        })
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      panZoomState.panBy({ x: -event.deltaX, y: -event.deltaY });
    };
    element.addEventListener('wheel', onWheel, { capture: true, passive: false });
    element.addEventListener('mousemove', onHover);
    element.addEventListener('mouseleave', onLeave);
    element.addEventListener('mousedown', onHandleDown);
    element.addEventListener('pointerdown', onDown, true);
    element.addEventListener('mousedown', onMouseDown, true);
    element.addEventListener('click', onClick);
    element.addEventListener('dblclick', onDoubleClick, true);
    element.addEventListener('contextmenu', onContextMenu);
    return () => {
      element.removeEventListener('wheel', onWheel, true);
      element.removeEventListener('mousemove', onHover);
      element.removeEventListener('mouseleave', onLeave);
      element.removeEventListener('mousedown', onHandleDown);
      cancelAnimationFrame(hoverFrame);
      element.removeEventListener('pointerdown', onDown, true);
      element.removeEventListener('mousedown', onMouseDown, true);
      endDrag();
      element.removeEventListener('click', onClick);
      element.removeEventListener('dblclick', onDoubleClick, true);
      element.removeEventListener('contextmenu', onContextMenu);
    };
  });

  // Space held (outside a field, the code editor and the buttons Space presses) makes a
  // left drag move the picture; let go, or the window losing focus, ends it.
  $effect(() => {
    const spaceIsPan = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.defaultPrevented) return false;
      const target = event.target as Element | null;
      if (isTypingTarget(target, ' ')) return false;
      return !target?.closest?.(
        'button, a[href], summary, [role="button"], [role="checkbox"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="slider"]'
      );
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!spaceIsPan(event)) return;
      event.preventDefault();
      panMode.space = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') panMode.space = false;
    };
    const onBlur = () => {
      panMode.space = false;
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      panMode.space = false;
    };
  });

  // The keys (selectionKeys.ts), when the keyboard is not busy elsewhere.
  $effect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && menu) {
        menu = undefined;
        return;
      }
      if (
        event.key === 'Escape' &&
        (selection.connectFrom || connectMode.pickingStart) &&
        !isTypingTarget(event.target as Element)
      ) {
        stopConnect();
        event.preventDefault();
        return;
      }
      // Escape while 移動 is pressed turns it off; the selection, if any, stays for the next.
      if (event.key === 'Escape' && panMode.on && !isTypingTarget(event.target as Element)) {
        stopPanMode();
        event.preventDefault();
        return;
      }
      // A button of the bar over the diagram keeps Tab, Enter and Space (selectionKeys.ts).
      const typing = isTypingTarget(event.target as Element, event.key);
      // Ctrl/⌘+A outside the fields: every object and arrow, selection or not.
      if (selectAllCommand(event, typing)) {
        const all = allSelectable(model);
        if (all.length === 0) return;
        event.preventDefault();
        selectMany(all);
        return;
      }
      // Ctrl+Z / Ctrl+Y outside the fields: the diagram's undo, selection or not.
      const history = historyCommand(event, typing);
      if (history) {
        event.preventDefault();
        codeHistory[history]();
        return;
      }
      // Ctrl+C / X / V / D outside the fields: copy, cut, paste, duplicate (nodeClipboard.ts).
      const clip = clipCommand(event, typing, !!window.getSelection()?.toString());
      if (clip && (clip === 'paste' || selection.items.length > 0)) {
        event.preventDefault();
        if (clip === 'copy') model.copy();
        else void model[clip]();
        return;
      }
      // Ctrl+0 / + / −: the picture's zoom, not the page's.
      const zoom = zoomCommand(event, typing);
      if (zoom && panZoomState) {
        event.preventDefault();
        if (zoom === 'fit') panZoomState.reset();
        else if (zoom === 'in') panZoomState.zoomIn();
        else panZoomState.zoomOut();
        return;
      }
      const command = keyCommand(event, selection.current, typing);
      if (!command) return;
      event.preventDefault();
      switch (command) {
        case 'addAfter':
          void model.addAfter();
          break;
        case 'addBranch':
          void model.addBranch();
          break;
        case 'clear':
          clearSelection();
          break;
        case 'delete':
          void model.remove();
          break;
        case 'next':
        case 'previous':
          model.step(command);
          break;
        case 'rename':
          requestRename();
          break;
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
</script>

{#each selection.items as item (selectionKey(item))}
  {@const box = boxes[selectionKey(item)]}
  {#if box}
    <div
      class="pointer-events-none absolute z-10 rounded-sm outline-2 outline-offset-2 outline-accent outline-dashed"
      style:left={`${box.left}px`}
      style:top={`${box.top}px`}
      style:width={`${box.width}px`}
      style:height={`${box.height}px`}
      data-testid={TID.selectionOutline}
      data-selected={selectionKey(item)}
      data-primary={sameSelection(item, selection.current) ? 'true' : undefined}>
    </div>
  {/if}
{/each}

{#if pointed}
  <div
    class="pointer-events-none absolute z-10 rounded-sm outline-2 outline-offset-2 outline-accent outline-dashed"
    style:left={`${pointed.left}px`}
    style:top={`${pointed.top}px`}
    style:width={`${pointed.width}px`}
    style:height={`${pointed.height}px`}
    data-testid={TID.codePointOutline}>
  </div>
{/if}
{#if hover && !isSelected(hover.item)}
  <div
    class="pointer-events-none absolute z-10 rounded-sm outline-2 outline-offset-2 outline-accent/40"
    style:left={`${hover.box.left}px`}
    style:top={`${hover.box.top}px`}
    style:width={`${hover.box.width}px`}
    style:height={`${hover.box.height}px`}
    data-testid={TID.hoverOutline}>
  </div>
{/if}
{#if hover?.connectable}
  <!-- Drag from one of these to another shape to draw an arrow (a click: the next shape clicked). -->
  {#each [{ x: hover.box.left + hover.box.width, y: hover.box.top + hover.box.height / 2 }, { x: hover.box.left + hover.box.width / 2, y: hover.box.top + hover.box.height }] as at, index (index)}
    <button
      type="button"
      class="absolute z-20 size-4 -translate-x-1/2 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-background bg-accent shadow hover:scale-125"
      style:left={`${at.x}px`}
      style:top={`${at.y}px`}
      title={t('canvas.connectHandle')}
      aria-label={t('canvas.connectHandle')}
      tabindex="-1"
      data-selection-ui
      data-connect-handle
      data-testid={TID.connectHandle}></button>
  {/each}
{/if}
{#if guide}
  <svg class="pointer-events-none absolute inset-0 z-20 size-full" data-testid={TID.connectGuide}>
    <defs>
      <marker
        id="connect-guide-head"
        markerWidth="8"
        markerHeight="8"
        refX="7"
        refY="4"
        orient="auto">
        <path d="M0,0 L8,4 L0,8 z" class="fill-accent" />
      </marker>
    </defs>
    <line
      x1={guide.x1}
      y1={guide.y1}
      x2={guide.x2}
      y2={guide.y2}
      class="stroke-accent"
      stroke-width="2"
      stroke-dasharray="6 4"
      marker-end="url(#connect-guide-head)" />
  </svg>
{/if}
{#if connectTarget}
  <div
    class="pointer-events-none absolute z-10 rounded-sm bg-accent/15 outline-2 outline-offset-2 outline-accent"
    style:left={`${connectTarget.left}px`}
    style:top={`${connectTarget.top}px`}
    style:width={`${connectTarget.width}px`}
    style:height={`${connectTarget.height}px`}
    data-testid={TID.connectTarget}>
  </div>
{/if}

<!-- The rename, typed over the selected object (F2, a double click, a new shape). -->
<InlineRename
  box={selection.current ? boxes[selectionKey(selection.current)] : undefined}
  group={!!model.object?.group} />

{#if band}
  <div
    class="pointer-events-none absolute z-10 border border-dashed border-accent bg-accent/10"
    style:left={`${band.left}px`}
    style:top={`${band.top}px`}
    style:width={`${band.width}px`}
    style:height={`${band.height}px`}
    data-testid={TID.selectionBand}>
  </div>
{/if}

{#if moving}
  {#if moving.target}
    <div
      class="pointer-events-none absolute z-10 rounded-sm border-2 border-accent bg-accent/10"
      style:left={`${moving.target.left}px`}
      style:top={`${moving.target.top}px`}
      style:width={`${moving.target.width}px`}
      style:height={`${moving.target.height}px`}
      data-testid={TID.dragTarget}>
    </div>
  {/if}
  <div
    class="pointer-events-none absolute z-20 rounded-sm border-2 border-dashed border-accent bg-accent/10"
    style:left={`${moving.ghost.left}px`}
    style:top={`${moving.ghost.top}px`}
    style:width={`${moving.ghost.width}px`}
    style:height={`${moving.ghost.height}px`}
    data-testid={TID.dragGhost}
    data-ok={moving.ok ? 'true' : 'false'}>
    <span
      class="absolute top-full left-0 mt-1 rounded-md border bg-card px-2 py-0.5 text-xs whitespace-nowrap shadow"
      class:text-muted-foreground={!moving.ok}>{moving.hint}</span>
  </div>
{/if}

{#if selection.connectFrom || connectMode.pickingStart}
  <div
    class="absolute top-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border bg-card py-1 pr-1 pl-3 text-sm shadow"
    role="status"
    data-selection-ui
    data-testid={TID.canvasConnectBanner}
    data-step={selection.connectFrom ? 'target' : 'start'}>
    <span>{t(selection.connectFrom ? 'canvas.connectTarget' : 'canvas.connectStart')}</span>
    <button
      type="button"
      class="rounded-md border px-2 py-0.5 text-xs hover:bg-muted"
      data-testid={TID.canvasConnectCancel}
      onclick={stopConnect}>{t('sel.cancel')}</button>
  </div>
{/if}

{#if model.done && !model.warning && !selection.renaming}
  <div
    class="pointer-events-none absolute bottom-2 left-2 z-20 flex max-w-[55%] items-center gap-2 rounded-md border bg-card py-1 pr-1 pl-3 text-sm shadow"
    role="status"
    data-testid={TID.selectionDone}>
    <!-- Only 元に戻す takes the mouse: a shape under the words can still be clicked. -->
    <span class="truncate">{model.done}</span>
    {#if codeHistory.canUndo}
      <button
        type="button"
        data-selection-ui
        class="pointer-events-auto shrink-0 rounded px-2 py-0.5 text-accent hover:bg-muted"
        data-testid={TID.selectionDoneUndo}
        onclick={() => {
          model.dismissDone();
          codeHistory.undo();
        }}>{t('sel.undo')}</button>
    {/if}
  </div>
{/if}

{#if model.warning}
  <div
    class="absolute bottom-2 left-1/2 z-20 max-w-[90%] -translate-x-1/2 rounded-md border bg-card px-3 py-1 text-sm shadow"
    role="status"
    data-selection-ui
    data-testid={TID.selectionWarning}>
    {model.warning}
  </div>
{/if}

{#if menu}
  <DiagramContextMenu
    x={menu.x}
    y={menu.y}
    target={menu.target}
    hostWidth={host?.clientWidth ?? 0}
    hostHeight={host?.clientHeight ?? 0}
    onclose={() => (menu = undefined)} />
{/if}
