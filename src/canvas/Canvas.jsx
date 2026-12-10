/**
 * LOOKING GLASS — Canvas Component (React)
 * V0.6: Infinite canvas with Stack & Folder drop-on-card support,
 * drag-to-select box (Visuals.mp4 / Stacks.mp4), and the floating
 * SelectionToolbar (STACK_BIG_TO_SMALL.mp4).
 *
 * Fixes applied (audit pass):
 *  - position:fixed on DropModePicker via CSS (not a fragment layout issue)
 *  - wheel event registered as { passive: false } via useEffect so preventDefault works
 *  - unused draggedType variable removed
 *  - panning lastPointer updated outside rAF to avoid stale reads on fast swipes
 *  - Touch-gesture stack wired via useTouchGestures (Branch A, NIGHTLY_SPEC_20261208.md)
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CanvasCard } from '../components/CanvasCard.jsx';
import { DropModePicker } from '../components/DropModePicker.jsx';
import { SelectionToolbar } from '../ui/SelectionToolbar.jsx';
import { ITEM_TYPES } from '../data/schema.js';
import { playSound } from '../utils/microSounds.js';
import { useTouchGestures } from '../hooks/useTouchGestures.js';

const DRAG_SELECT_THRESHOLD = 4; // px before a click on empty canvas becomes a box-select

export function Canvas({
  items,
  viewport,
  selectedIds,
  onViewportChange,
  onSelectItem,
  onSetSelection,
  onClearSelection,
  onItemMove,
  onItemSave,
  onItemDelete,
  onLightbox,
  onCreateStack,
  onAddToStack,
  onCreateFolder,
  onAddToFolder,
  onAddToFichario,
  onContextMenu,
  onOpenFolder,
  onColorSelected,
  onCopyLinkSelected,
  onDeleteSelected,
  onArrangeSelected,
}) {
  const viewportRef = useRef(null);
  const worldRef    = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const isPanning    = useRef(false);
  const lastPointer  = useRef({ x: 0, y: 0 });
  const rafId        = useRef(null);
  const dragItem     = useRef(null);
  const dragStart    = useRef({ x: 0, y: 0, itemX: 0, itemY: 0 });
  const hasMoved     = useRef(false);
  const transformRef = useRef(transform); // always-current transform for rAF closures

  // Multi-pointer guard. The gesture recognizer (useTouchGestures) owns the
  // actual pinch maths; this map only tracks the pointer COUNT so the inline
  // pointer handler can bail out early while a pinch is in progress.
  const activePointers = useRef(new Map()); // pointerId -> {x, y}

  // Drop-mode picker state
  const [picker, setPicker] = useState(null); // { x, y, draggedId, targetId }

  // Drag-to-select box state
  const [selectBox, setSelectBox] = useState(null); // { startX, startY, x, y, w, h } in screen coords
  const isBoxSelecting = useRef(false);
  const boxAdditive = useRef(false);

  // Keep transformRef in sync
  useEffect(() => { transformRef.current = transform; }, [transform]);

  // Sync viewport from store (only when changed externally, not from local wheel/pan)
  const lastExternalViewport = useRef(null);
  const isInternalChange = useRef(false);

  // Stable engine options for the touch-gesture hook — useMemo prevents
  // re-registering pointer listeners on every render (useTouchGestures.js:62).
  const engineOptions = useMemo(() => ({
    applyPan: (dx, dy) => {
      // A card drag owns the pointer: never pan the viewport at the same time.
      if (dragItem.current) return;
      // Pan wins over box-select once the gesture is recognised as a pan:
      // the recognizer only emits 'pan' after the movement passes the slop
      // threshold, so a plain click still clears the selection and a
      // deliberate drag pans instead of drawing a selection rectangle.
      if (isBoxSelecting.current) {
        isBoxSelecting.current = false;
        setSelectBox(null);
      }
      const t = transformRef.current;
      const newTransform = {
        ...t,
        x: t.x + dx,
        y: t.y + dy,
      };
      setTransform(newTransform);
      isInternalChange.current = true;
      onViewportChange(newTransform);
      lastExternalViewport.current = newTransform;
    },
    applyPinch: (center, scaleDelta) => {
      const t = transformRef.current;
      const newScale = Math.min(3, Math.max(0.1, t.scale * scaleDelta));
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = center.x - rect.left;
      const cy = center.y - rect.top;
      const newTransform = {
        x: cx - (cx - t.x) * (newScale / t.scale),
        y: cy - (cy - t.y) * (newScale / t.scale),
        scale: newScale,
      };
      setTransform(newTransform);
      isInternalChange.current = true;
      onViewportChange(newTransform);
      lastExternalViewport.current = newTransform;
    },
    applyDoubleTapZoom: (center) => {
      const t = transformRef.current;
      const targetScale = t.scale === 1 ? 2 : 1;
      const newScale = Math.min(3, Math.max(0.1, targetScale));
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = center.x - rect.left;
      const cy = center.y - rect.top;
      const newTransform = {
        x: cx - (cx - t.x) * (newScale / t.scale),
        y: cy - (cy - t.y) * (newScale / t.scale),
        scale: newScale,
      };
      setTransform(newTransform);
      isInternalChange.current = true;
      onViewportChange(newTransform);
      lastExternalViewport.current = newTransform;
    },
  }), [onViewportChange]);

  // Wire the touch-gesture hook into the viewport ref. The hook's
  // useLayoutEffect depends on engineOptions; wrapping it in useMemo
  // ensures the pointer listeners are not re-registered on every render.
  useTouchGestures(viewportRef, engineOptions);

  useEffect(() => {
    // Skip if this viewport was just set by us (wheel/pan)
    if (lastExternalViewport.current === viewport) return;
    if (isInternalChange.current) {
      isInternalChange.current = false;
      return;
    }
    setTransform(viewport);
  }, [viewport]);

  const applyTransform = useCallback((t) => {
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${t.x}px, ${t.y}px) scale(${t.scale})`;
    }
  }, []);

  useEffect(() => {
    applyTransform(transform);
  }, [transform, applyTransform]);

  // Dismiss picker on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') setPicker(null); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Non-passive wheel for zoom (React onWheel is passive in React 17+)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handler = (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const t = transformRef.current;
      const newScale = Math.min(3, Math.max(0.1, t.scale * delta));
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const newTransform = {
        x: cx - (cx - t.x) * (newScale / t.scale),
        y: cy - (cy - t.y) * (newScale / t.scale),
        scale: newScale,
      };
      setTransform(newTransform);
      isInternalChange.current = true;
      onViewportChange(newTransform);
      lastExternalViewport.current = newTransform;
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [onViewportChange]);

  // ── Panning + drag-to-select ─────────────────────────────────────────

  const handlePointerDown = useCallback((e) => {
    // Track pointer for pinch gesture
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // If two or more pointers are now down, lock into pinch-zoom mode
    if (activePointers.current.size >= 2) {
      isPanning.current = false;
      isBoxSelecting.current = false;
      setSelectBox(null);
      return;
    }

    if (e.target.closest('.canvas-card')) return;
    if (e.target === viewportRef.current || e.target === worldRef.current) {
      setPicker(null);

      // Start a potential drag-select box. We don't commit to panning vs.
      // box-select until the pointer actually moves (see handlePointerMove),
      // so a plain click on empty canvas still clears selection as before.
      isBoxSelecting.current = true;
      boxAdditive.current = e.shiftKey || e.ctrlKey || e.metaKey;
      const rect = viewportRef.current.getBoundingClientRect();
      setSelectBox({
        startX: e.clientX - rect.left,
        startY: e.clientY - rect.top,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        w: 0,
        h: 0,
      });

      isPanning.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      viewportRef.current.setPointerCapture(e.pointerId);
      viewportRef.current.style.cursor = 'grabbing';
    }
  }, []);

  const handlePointerMove = useCallback((e) => {
    // ── Pinch-to-zoom: two-finger gesture ──────────────────────────────────
    // The recognizer (useTouchGestures hook) is the single source of truth
    // for pan/pinch/doubletap — suppressing the inline handler branch
    // to avoid double-speed panning/zooming. See the escape clause in
    // NIGHTLY_SPEC_20261208.md §1.2 item 6.
    if (activePointers.current.size >= 2) {
      // Hook handles pinch-to-zoom via engineOptions.applyPinch.
      // Inline handling would double-apply the transform.
      return;
    }

    // Box-select is drawn only while the gesture is still ambiguous (under
    // the slop threshold). Once the recognizer classifies the gesture as a
    // pan it clears isBoxSelecting, and the hook's applyPan moves the
    // viewport. The two paths therefore never run at the same time.
    if (isBoxSelecting.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const curX = e.clientX - rect.left;
      const curY = e.clientY - rect.top;

      setSelectBox((prev) => {
        if (!prev) return prev;
        const dx = curX - prev.startX;
        const dy = curY - prev.startY;
        return {
          ...prev,
          x: Math.min(prev.startX, curX),
          y: Math.min(prev.startY, curY),
          w: Math.abs(dx),
          h: Math.abs(dy),
        };
      });
    }

    if (isPanning.current) {
      // Hook handles panning via engineOptions.applyPan.
      // Inline handling would double-speed the pan.
      return;
    }

    if (dragItem.current) {
      hasMoved.current = true;
      const clientX = e.clientX;
      const clientY = e.clientY;

      if (rafId.current) cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        const t = transformRef.current;
        const dx = (clientX - dragStart.current.x) / t.scale;
        const dy = (clientY - dragStart.current.y) / t.scale;
        dragItem.current.style.left = `${dragStart.current.itemX + dx}px`;
        dragItem.current.style.top  = `${dragStart.current.itemY + dy}px`;

        // Highlight drop target under dragged card
        dragItem.current.style.pointerEvents = 'none';
        const el = document.elementFromPoint(clientX, clientY);
        dragItem.current.style.pointerEvents = '';

        const target = el?.closest('.canvas-card');
        document.querySelectorAll('.drop-target-stack, .drop-target-folder, .drop-target-fichario').forEach((el) => {
          el.classList.remove('drop-target-stack', 'drop-target-folder', 'drop-target-fichario');
        });
        if (target && target !== dragItem.current) {
          const t = target.dataset.type;
          if (t === ITEM_TYPES.FICHARIO && dragItem.current.dataset.type === ITEM_TYPES.FICHARIO) target.classList.add('drop-target-fichario');
          else if (t === ITEM_TYPES.FOLDER)      target.classList.add('drop-target-folder');
          else if (t === ITEM_TYPES.STACK)  target.classList.add('drop-target-stack');
          else                              target.classList.add('drop-target-folder');
        }
      });
    }
  }, []);

  const finishBoxSelect = useCallback(() => {
    // A gesture that turned into a pan has no selection rectangle to commit.
    if (!selectBox || !worldRef.current) return;
    if (!isBoxSelecting.current) return;
    const { x, y, w, h } = selectBox;

    // Only commit a selection if the box actually has area — otherwise
    // this was just a click, which the existing clear-selection logic below
    // already handles.
    if (w > DRAG_SELECT_THRESHOLD || h > DRAG_SELECT_THRESHOLD) {
      const viewportRect = viewportRef.current.getBoundingClientRect();
      const boxScreen = {
        left: viewportRect.left + x,
        top: viewportRect.top + y,
        right: viewportRect.left + x + w,
        bottom: viewportRect.top + y + h,
      };

      const hitIds = [];
      worldRef.current.querySelectorAll('.canvas-card').forEach((el) => {
        const r = el.getBoundingClientRect();
        const overlaps = !(r.right < boxScreen.left || r.left > boxScreen.right || r.bottom < boxScreen.top || r.top > boxScreen.bottom);
        if (overlaps && el.dataset.id) hitIds.push(el.dataset.id);
      });

      if (hitIds.length > 0) {
        if (boxAdditive.current) {
          onSetSelection?.(new Set([...selectedIds, ...hitIds]));
        } else {
          onSetSelection?.(new Set(hitIds));
        }
      } else if (!boxAdditive.current) {
        onClearSelection();
      }
    }

    setSelectBox(null);
    isBoxSelecting.current = false;
  }, [selectBox, selectedIds, onSetSelection, onClearSelection]);

  const handlePointerUp = useCallback((e) => {
    // Clean up the multi-pointer guard
    activePointers.current.delete(e.pointerId);

    // Clear all drop highlights
    document.querySelectorAll('.drop-target-stack, .drop-target-folder, .drop-target-fichario').forEach((el) => {
      el.classList.remove('drop-target-stack', 'drop-target-folder', 'drop-target-fichario');
    });

    const wasBoxSelecting = isBoxSelecting.current;
    const boxHadArea = selectBox && (selectBox.w > DRAG_SELECT_THRESHOLD || selectBox.h > DRAG_SELECT_THRESHOLD);

    if (wasBoxSelecting) {
      finishBoxSelect();
    }

    if (isPanning.current) {
      isPanning.current = false;
      if (viewportRef.current) viewportRef.current.style.cursor = 'grab';
      // A plain click (no box drag, no pan-with-area) on empty canvas clears
      // selection, matching the previous click-to-deselect behaviour.
      if (wasBoxSelecting && !boxHadArea && !boxAdditive.current) {
        onClearSelection();
      }
      isInternalChange.current = true;
      lastExternalViewport.current = transformRef.current;
      onViewportChange(transformRef.current);
    }

    if (dragItem.current && hasMoved.current) {
      const draggedId = dragItem.current.dataset.id;

      // Reset visual state
      dragItem.current.style.zIndex  = dragItem.current.dataset.zIndex || 0;
      dragItem.current.style.cursor  = 'grab';
      dragItem.current.style.transition = '';

      // Hit-test for drop target
      dragItem.current.style.pointerEvents = 'none';
      const el = document.elementFromPoint(e.clientX, e.clientY);
      dragItem.current.style.pointerEvents = '';
      const target = el?.closest('.canvas-card');

      if (target && target !== dragItem.current) {
        const targetId   = target.dataset.id;
        const targetType = target.dataset.type;
        const draggedType = dragItem.current.dataset.type;

        if (targetType === ITEM_TYPES.FICHARIO && draggedType === ITEM_TYPES.FICHARIO) {
          onAddToFichario?.(draggedId, targetId);
          playSound('drop');
          dragItem.current = null;
          hasMoved.current = false;
          return;
        } else if (targetType === ITEM_TYPES.FOLDER) {
          onAddToFolder?.(draggedId, targetId);
          playSound('drop');
          dragItem.current = null;
          hasMoved.current = false;
          return;
        } else if (targetType === ITEM_TYPES.STACK) {
          onAddToStack?.(draggedId, targetId);
          playSound('drop');
          dragItem.current = null;
          hasMoved.current = false;
          return;
        } else {
          // Regular card → show Stack / Folder picker
          const rect = target.getBoundingClientRect();
          setPicker({
            x: rect.left + rect.width / 2,
            y: rect.top,
            draggedId,
            targetId,
          });
          dragItem.current = null;
          hasMoved.current = false;
          return;
        }
      }

      // Normal drop — save final position
      const finalX = parseFloat(dragItem.current.style.left);
      const finalY = parseFloat(dragItem.current.style.top);
      onItemMove(draggedId, finalX, finalY);
      // Micro-sound: card settled on the canvas (one per real drop only)
      playSound('drop');
    }

    dragItem.current = null;
    hasMoved.current = false;
  }, [selectBox, finishBoxSelect, onViewportChange, onItemMove, onAddToStack, onAddToFolder, onAddToFichario, onClearSelection]);

  // A cancelled pointer (OS gesture takeover, scroll interrupt, etc.) must
  // NOT commit anything: no onItemMove, no drop picker, no box-select
  // finalisation, no selection clear. Just abandon the in-flight gesture
  // and restore the idle visual state. The next render snaps any card that
  // was being dragged back to its stored position.
  const handlePointerCancel = useCallback((e) => {
    if (rafId.current) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }

    activePointers.current.delete(e.pointerId);

    document.querySelectorAll('.drop-target-stack, .drop-target-folder, .drop-target-fichario').forEach((el) => {
      el.classList.remove('drop-target-stack', 'drop-target-folder', 'drop-target-fichario');
    });

    if (dragItem.current) {
      dragItem.current.style.zIndex = dragItem.current.dataset.zIndex || 0;
      dragItem.current.style.cursor = 'grab';
      dragItem.current.style.transition = '';
      dragItem.current.style.pointerEvents = '';
    }

    isPanning.current = false;
    isBoxSelecting.current = false;
    dragItem.current = null;
    hasMoved.current = false;
    setSelectBox(null);
    if (viewportRef.current) viewportRef.current.style.cursor = 'grab';
  }, []);

  // ── Card drag start ────────────────────────────────────────────────────

  const handleCardDragStart = useCallback((e, itemId) => {
    if (
      e.target.closest('.card-note-editor') ||
      e.target.closest('a') ||
      e.target.closest('button') ||
      e.target.closest('input') ||
      e.target.closest('.folder-tab') ||
      e.target.closest('.stack-hint')
    ) return;

    e.stopPropagation();
    const card = document.querySelector(`[data-id="${itemId}"]`);
    if (card) {
      dragItem.current  = card;
      hasMoved.current  = false;
      // Read current position from DOM (may differ from item prop after drag)
      const currentX = parseFloat(card.style.left) || 0;
      const currentY = parseFloat(card.style.top) || 0;
      dragStart.current = { x: e.clientX, y: e.clientY, itemX: currentX, itemY: currentY };
      card.style.zIndex     = 9999;
      card.style.cursor     = 'grabbing';
      card.style.transition = 'none';
    }
  }, []);

  // ── Picker handlers ───────────────────────────────────────────────────

  const handlePickerStack = useCallback(async () => {
    if (!picker) return;
    await onCreateStack?.([picker.draggedId, picker.targetId]);
    setPicker(null);
  }, [picker, onCreateStack]);

  const handlePickerFolder = useCallback(async () => {
    if (!picker) return;
    await onCreateFolder?.([picker.draggedId, picker.targetId], 'Folder name', '');
    setPicker(null);
  }, [picker, onCreateFolder]);

  // ── Selection toolbar handlers ────────────────────────────────────────

  const selectedArray = [...selectedIds];
  const selectedColor = (() => {
    if (selectedArray.length !== 1) return null;
    const el = items.find((i) => i.id === selectedArray[0]);
    return el?.meta?.color || null;
  })();

  return (
    <div
      ref={viewportRef}
      className="canvas-viewport"
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        /* MOBILE-UI-STANDARD L-1/L-4: guarantee the canvas container can never
           exceed the viewport width (no flex min-content blow-out, no overflow).
           The large 5000px world inside is intentionally clipped by this
           overflow:hidden ancestor — the standard's sanctioned infinite-canvas
           pattern — so it is correctly excluded from per-element overflow. */
        minWidth: 0,
        maxWidth: '100%',
        minHeight: '100dvh',
        cursor: 'grab',
        touchAction: 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      /* onWheel is intentionally omitted — handled via non-passive useEffect above */
    >
      <div
        ref={worldRef}
        id="canvas-world"
        style={{
          position: 'absolute',
          inset: 0,
          minWidth: '5000px',
          minHeight: '5000px',
          transformOrigin: '0 0',
          willChange: 'transform',
          overflow: 'hidden',
        }}
      >
        {items.map((item) => (
          <CanvasCard
            key={item.id}
            item={item}
            isSelected={selectedIds.has(item.id)}
            scale={transform.scale}
            onSelect={(multi) => onSelectItem(item.id, multi)}
            onDragStart={(e) => handleCardDragStart(e, item.id)}
            onSave={(updates) => onItemSave(item.id, updates)}
            onDelete={() => onItemDelete(item.id)}
            onLightbox={() => onLightbox(item)}
            onContextMenu={onContextMenu}
            onOpenFolder={onOpenFolder}
          />
        ))}
      </div>

      {/* Drag-to-select rectangle */}
      {selectBox && (selectBox.w > 1 || selectBox.h > 1) && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `${selectBox.x}px`,
            top: `${selectBox.y}px`,
            width: `${selectBox.w}px`,
            height: `${selectBox.h}px`,
            border: '1px solid rgba(255,255,255,0.45)',
            background: 'rgba(255,255,255,0.06)',
            borderRadius: '2px',
            pointerEvents: 'none',
            zIndex: 'var(--z-canvas-ui)',
          }}
        />
      )}

      {picker && createPortal(
        <DropModePicker
          x={picker.x}
          y={picker.y}
          onStack={handlePickerStack}
          onFolder={handlePickerFolder}
          onDismiss={() => setPicker(null)}
        />,
        document.body
      )}

      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          boxSizing: 'border-box',
          zIndex: 'var(--z-canvas-ui)',
          /* MOBILE-UI-STANDARD (2): the wide SelectionToolbar (color/stack/
             folder/arrange/copy/delete/clear) can exceed the 390px viewport on
             small phones, so this docked ancestor is an overflow-x-auto scroller.
             The standard excludes overflow-x:auto ancestors from per-element
             horizontal-overflow checks — the toolbar stays reachable, never
             clipped, and the rest of the layout is untouched. */
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          /* S-1: bottom-docked UI honours the safe-area insets (never bare
             bottom:0) so the toolbar clears the home indicator / notches. */
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
        }}
      >
        <SelectionToolbar
          count={selectedIds.size}
          canStack={selectedIds.size > 1}
          canFolder={selectedIds.size > 1}
          canArrange={selectedIds.size > 1}
          activeColor={selectedColor}
          onColor={(hex) => onColorSelected?.(hex)}
          onStack={() => onCreateStack?.(selectedArray)}
          onFolder={() => onCreateFolder?.(selectedArray, 'Folder name', '')}
          onArrange={() => onArrangeSelected?.(selectedArray)}
          onCopyLink={() => onCopyLinkSelected?.()}
          onDelete={() => onDeleteSelected?.()}
          onClear={() => onClearSelection()}
        />
      </div>
    </div>
  );
}
