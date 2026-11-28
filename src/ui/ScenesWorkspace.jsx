/**
 * LOOKING GLASS — Scenes Workspace Shell (Phase 3: Supercharge Scenes)
 *
 * Self-contained workspace that mounts the three Phase-3 panels — SVG Element
 * Library, Animation Presets, Keyframe Timeline — and renders a live preview
 * stage of the scene using Framer-Motion. Owns its own scene state so it can be
 * dropped in / torn down by App.jsx behind a `showScenes` gate without touching
 * unrelated components.
 *
 * Stage rendering: each element is drawn as a motion.* SVG node driven by its
 * `animation.preset` (via PRESET_VARIANTS from AnimationPresets.jsx). Playing
 * runs a rAF loop that advances `currentTime` (0..1) over `meta.durationMs`,
 * moving the timeline playhead; scrubbing pauses and sets the playhead.
 *
 * Phase 5 wiring: Share (base64url link), Library (starter scenes + remix) and
 * Export (copy as React + Framer Motion) are surfaced as header actions. The
 * Gallery panel and the AI enhancer modes are now surfaced as header actions.
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FilmStrip, Plus, Question } from '@phosphor-icons/react';
import ScenesTour from './ScenesTour.jsx';
import { hasSeenScenesTour, markScenesTourSeen } from '../onboarding/scenesTourStore.js';
import { toast } from 'react-hot-toast';
import SvgElementLibrary from './SvgElementLibrary.jsx';
import AnimationPresets from './AnimationPresets.jsx';
import KeyframeTimeline from './KeyframeTimeline.jsx';
import SceneShareModal from './SceneShareModal.jsx';
import SceneLibraryPanel from './SceneLibraryPanel.jsx';
import SceneA11yPanel from './SceneA11yPanel.jsx';
import { createScene, createElement, validateScene } from '../lib/sceneSchema.js';
import { buildSceneFromPage, pickPrioritySvgs, summarizeForToast } from '../lib/scenes/sceneUrlImport.js';
import { getPresetVariants } from './AnimationPresets.jsx';
import SceneGalleryPanel from './SceneGalleryPanel.jsx';
import SceneExportMenu from './SceneExportMenu.jsx';
import SceneUrlImportPanel from './SceneUrlImportPanel.jsx';
import { ENHANCER_MODES, enhanceScene } from '../lib/scenes/sceneEnhance.js';
import { recordEvent } from '../lib/analytics/usageStore.js';
import SceneStateMachinePanel from './SceneStateMachinePanel.jsx';
import SceneMetricsPanel from './SceneMetricsPanel.jsx';
import SceneFeedbackPanel from './SceneFeedbackPanel.jsx';
import {
  createSceneElementStateMachine,
  stateMachineToSvgAttrs,
} from '../lib/scenes/sceneStateMachine.js';
import {
  buildSceneOperationPrompt,
  parseSceneOperationResult,
  buildVariantScene,
} from '../lib/scenes/sceneStructuredOutput.js';

// ── SVG element renderer ──────────────────────────────────

function renderSvgElement(el, isSelected, stateAttrs = {}) {
  const variants = getPresetVariants(el.animation?.preset);
  const common = {
    variants,
    initial: variants ? 'initial' : false,
    animate: variants ? 'animate' : undefined,
    style: { ...stateAttrs, outline: isSelected ? '1px dashed var(--color-accent)' : 'none' },
  };
  switch (el.kind) {
    case 'rect':
      return <motion.rect {...common} x={el.props.x} y={el.props.y} width={el.props.width} height={el.props.height} fill={el.props.fill} rx={6} />;
    case 'circle':
      return <motion.circle {...common} cx={el.props.cx} cy={el.props.cy} r={el.props.r} fill={el.props.fill} />;
    case 'ellipse':
      return <motion.ellipse {...common} cx={el.props.cx} cy={el.props.cy} rx={el.props.rx} ry={el.props.ry} fill={el.props.fill} />;
    case 'line':
      return <motion.line {...common} x1={el.props.x1} y1={el.props.y1} x2={el.props.x2} y2={el.props.y2} stroke={el.props.stroke} strokeWidth={el.props.strokeWidth} strokeLinecap="round" />;
    case 'path':
      return <motion.path {...common} d={el.props.d} fill={el.props.fill} />;
    case 'text':
      return (
        <motion.text {...common} x={el.props.x} y={el.props.y} fill={el.props.fill} fontSize={el.props.fontSize} fontFamily="var(--font-display)" fontWeight={700}>
          {el.props.content}
        </motion.text>
      );
    default:
      return null;
  }
}

// ── Workspace ─────────────────────────────────────────────

/**
 * Props:
 *   onClose      {() => void}   Tear down the workspace (clears showScenes in parent).
 *   initialScene {object|null}  Optional scene to open with (e.g. from a share link).
 */
export default function ScenesWorkspace({ onClose, initialScene = null }) {
  const [scene, setScene] = useState(() => {
    // A scene from a share link is untrusted: normalise through the schema so the
    // zod defaults populate. A link whose JSON omits meta/elements still passes
    // validation but would crash on scene.elements.find().
    if (initialScene) {
      const result = validateScene(initialScene);
      if (result.ok) return result.data;
    }
    return createScene({ name: 'Scene 1' });
  });
  const [selectedId, setSelectedId] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showA11y, setShowA11y] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showTour, setShowTour] = useState(() => !hasSeenScenesTour());
  const [generatingVariant, setGeneratingVariant] = useState(false);
  const [showUrlImport, setShowUrlImport] = useState(false);
  const [machineVersion, setMachineVersion] = useState(0);
  const rafRef = useRef(null);
  const elementMachinesRef = useRef(null);

  if (!elementMachinesRef.current) {
    elementMachinesRef.current = createSceneElementStateMachine();
  }

  const handleCloseTour = useCallback(() => {
    markScenesTourSeen();
    setShowTour(false);
  }, []);

  const selectedElement = scene.elements.find((e) => e.id === selectedId) || null;
  const selectedState = selectedElement ? elementMachinesRef.current.getState(selectedElement.id) : null;

  const elementStateAttrs = useMemo(() => {
    const attrs = {};
    for (const el of scene.elements) {
      const machine = elementMachinesRef.current.get(el.id);
      attrs[el.id] = machine ? stateMachineToSvgAttrs(machine) : {};
    }
    return attrs;
    // machineVersion is the render trigger for the mutable machine registry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.elements, machineVersion]);

  // Playback loop: advance the playhead over the scene duration.
  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last;
      last = now;
      setCurrentTime((t) => {
        const next = t + dt / (scene.meta.durationMs || 3000);
        return next >= 1 ? 0 : next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, scene.meta.durationMs]);

  useEffect(() => {
    recordEvent({ ts: Date.now(), kind: 'scene_open', payload: { sceneId: (scene && scene.meta && scene.meta.id) || null } });
    return () => {
      recordEvent({ ts: Date.now(), kind: 'scene_close', payload: {} });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInsert = useCallback((elementDef) => {
    setScene((prev) => {
      const next = { ...prev, elements: [...prev.elements, elementDef] };
      // Validate defensively (keeps state consistent with the schema).
      if (!validateScene(next).ok) return prev;
      return next;
    });
    setSelectedId(elementDef.id);
  }, []);

  const handleApplyPreset = useCallback((presetId) => {
    recordEvent({ ts: Date.now(), kind: 'animation_apply', payload: { animationId: presetId } });
    setScene((prev) => ({
      ...prev,
      elements: prev.elements.map((e) =>
        e.id === selectedId ? { ...e, animation: { ...e.animation, preset: presetId } } : e,
      ),
    }));
  }, [selectedId]);

  const handleAddKeyframe = useCallback((t) => {
    setScene((prev) => ({
      ...prev,
      elements: prev.elements.map((e) => {
        if (e.id !== selectedId) return e;
        const existing = e.animation.keyframes.filter((k) => Math.abs(k.at - t) > 0.01);
        return {
          ...e,
          animation: {
            ...e.animation,
            keyframes: [...existing, { at: t, props: {} }].sort((a, b) => a.at - b.at),
          },
        };
      }),
    }));
  }, [selectedId]);

  const handleScrub = useCallback((t) => {
    setPlaying(false);
    setCurrentTime(t);
  }, []);

  const handleTogglePlay = useCallback(() => setPlaying((p) => !p), []);

  const handleClear = useCallback(() => {
    setScene(createScene({ name: 'Scene 1' }));
    setSelectedId(null);
    setCurrentTime(0);
    setPlaying(false);
  }, []);

  // Remix: replace the working scene with a deep-cloned starter scene.
  const handleRemix = useCallback((remixed) => {
    recordEvent({ ts: Date.now(), kind: 'gallery_remix', payload: { sceneId: (remixed && remixed.meta && remixed.meta.id) || null } });
    setScene(remixed);
    setSelectedId(null);
    setCurrentTime(0);
    setPlaying(false);
    setShowLibrary(false);
  }, []);

  // Export: record which format was successfully copied to the clipboard.
  const handleExported = useCallback((format) => {
    recordEvent({ ts: Date.now(), kind: 'export', payload: { format } });
  }, []);

  const handleImported = useCallback((importedScene) => {
    if (!importedScene) return;
    setScene((prev) => {
      const next = { ...prev, elements: [...prev.elements, ...importedScene.elements] };
      // Validate defensively (keeps state consistent with the schema).
      if (!validateScene(next).ok) return prev;
      return next;
    });
    setSelectedId(null);
    setCurrentTime(0);
    setPlaying(false);
    toast.success('Imported from URL');
    recordEvent({ ts: Date.now(), kind: 'url_import', payload: { sceneId: importedScene.id } });
  }, []);

  // AI scene enhancer: apply one mode to the current scene via the pure helper.
  const handleEnhance = useCallback((e) => {
    const modeId = e.target.value;
    if (!modeId) return;
    const result = enhanceScene(scene, modeId, { now: Date.now() });
    if (result.ok) {
      setScene(result.scene);
      setSelectedId(null);
      setCurrentTime(0);
      setPlaying(false);
      toast.success('Enhanced: ' + modeId + ' (' + result.changes.length + ' changes)');
      recordEvent({ ts: Date.now(), kind: 'ai_enhance', payload: { mode: modeId } });
    } else {
      toast.error(result.error || 'Enhance failed');
    }
    e.target.value = '';
  }, [scene]);

  const handleStateEvent = useCallback((event) => {
    if (!selectedId) return;
    elementMachinesRef.current.transitionElement(selectedId, event);
    setMachineVersion((v) => v + 1);
  }, [selectedId]);

  const handleResetState = useCallback(() => {
    if (!selectedId) return;
    elementMachinesRef.current.resetElement(selectedId);
    setMachineVersion((v) => v + 1);
  }, [selectedId]);

  // Generate a structured AI variant through the real server route. On any
  // failure we surface a toast and leave the scene untouched (no fabrication).
  const handleGenerateVariant = useCallback(async () => {
    if (generatingVariant) return;
    setGeneratingVariant(true);
    try {
      const prompt = buildSceneOperationPrompt(scene, 'variant', { name: scene.name });
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'auto/best-free',
          temperature: 0.4,
          max_tokens: 2000,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        const message = detail && detail.error ? detail.error : `Request failed (${response.status})`;
        throw new Error(message);
      }

      const payload = await response.json();
      const raw = payload && payload.choices && payload.choices[0] && payload.choices[0].message
        ? payload.choices[0].message.content
        : '';
      const parsed = parseSceneOperationResult(raw);
      if (!parsed.ok) {
        toast.error('AI returned an unusable scene: ' + (parsed.error || 'unknown error'));
        return;
      }

      const next = buildVariantScene(scene, parsed.data);
      if (!next) {
        toast.error('Could not build a valid variant scene');
        return;
      }

      setScene(next);
      setSelectedId(null);
      setCurrentTime(0);
      setPlaying(false);
      toast.success('Variant generated');
      recordEvent({ ts: Date.now(), kind: 'ai_variant', payload: { mode: 'variant' } });
    } catch (err) {
      toast.error('Variant generation failed: ' + (err && err.message ? err.message : 'network error'));
    } finally {
      setGeneratingVariant(false);
    }
  }, [scene, generatingVariant]);

  const activePreset = selectedElement?.animation?.preset || null;

  return (
    <div
      role="region"
      aria-label="Scenes workspace"
      style={{
        position: 'absolute',
        inset: '0',
        zIndex: 'var(--z-toolbar, 100)',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--color-bg, #0A0A0A)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '12px',
          minHeight: '44px',
          padding: '8px 16px',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--glass-frost)',
        }}
      >
        <FilmStrip size={20} weight="regular" style={{ color: 'var(--color-accent)' }} />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '16px', fontWeight: 700, letterSpacing: '0.02em' }}>
          Scenes
        </span>
        <input
          value={scene.name}
          onChange={(e) => setScene((prev) => ({ ...prev, name: e.target.value }))}
          aria-label="Scene name"
          style={{
            minHeight: '44px',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--color-bg-raised)',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-body)',
            fontSize: '13px',
            padding: '0 10px',
            outline: 'none',
            width: '200px',
            maxWidth: '40vw',
          }}
        />
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: '9px', color: 'var(--text-disabled)', marginLeft: 'auto' }}>
          {scene.elements.length} element{scene.elements.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          onClick={handleClear}
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', padding: '0 12px',
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          <Plus size={14} weight="bold" /> New
        </button>
        <button
          type="button"
          onClick={() => setShowExport(true)}
          aria-label="Open scene export formats"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          Export
        </button>
        <button
          type="button"
          onClick={() => setShowUrlImport(true)}
          aria-label="Import from URL"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          Import from URL
        </button>
        <button
          type="button"
          onClick={() => setShowA11y(true)}
          aria-label="Run accessibility audit"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          A11y
        </button>

        <button
          type="button"
          onClick={() => setShowLibrary(true)}
          aria-label="Open starter scene library"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          Library
        </button>
        <button
          type="button"
          onClick={() => setShowGallery(true)}
          aria-label="Open scene gallery"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          Gallery
        </button>
        <button
          type="button"
          onClick={() => setShowTour(true)}
          aria-label="Show scenes tour"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          <Question size={16} weight="regular" />
        </button>
        <button
          type="button"
          onClick={() => setShowShare(true)}
          aria-label="Share scene"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-accent)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          Share
        </button>
        <select
          aria-label="AI scene enhancer mode"
          defaultValue=""
          onChange={handleEnhance}
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)', fontSize: '10px', cursor: 'pointer',
          }}
        >
          <option value="" disabled>Enhance…</option>
          {ENHANCER_MODES.map((m) => (
            <option key={m.id} value={m.id}>{m.label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleGenerateVariant}
          disabled={generatingVariant}
          aria-label="Generate an AI variant of this scene"
          style={{
            display: 'flex', alignItems: 'center', gap: '4px', minHeight: '44px', minWidth: '44px',
            padding: '0 12px', flexShrink: 0,
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)', color: 'var(--text-accent)',
            fontFamily: 'var(--font-ui)', fontSize: '10px',
            cursor: generatingVariant ? 'not-allowed' : 'pointer',
            opacity: generatingVariant ? 0.6 : 1,
          }}
        >
          {generatingVariant ? 'Generating…' : 'Generate Variant'}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scenes workspace"
          title="Close"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', width: '44px', height: '44px',
            minWidth: '44px', minHeight: '44px', flexShrink: 0, border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md, 8px)', background: 'var(--glass-frost)',
            color: 'var(--text-secondary)', cursor: 'pointer',
          }}
        >
          <X size={18} weight="regular" />
        </button>
      </div>

      {/* Body: left = preview stage, right = panel rail */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Preview stage */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            background: scene.background === 'transparent' ? 'transparent' : scene.background,
            backgroundImage: 'radial-gradient(circle, rgba(127,127,127,0.18) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <svg width="100%" height="100%" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid meet">
            <AnimatePresence>
              {scene.elements.map((el) => (
                <g
                  key={el.id}
                  onClick={() => setSelectedId(el.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {renderSvgElement(el, el.id === selectedId, elementStateAttrs[el.id])}
                </g>
              ))}
            </AnimatePresence>
          </svg>
          {scene.elements.length === 0 && (
            <div style={{ position: 'absolute', fontFamily: 'var(--font-ui)', fontSize: '11px', color: 'var(--text-disabled)', textAlign: 'center' }}>
              Insert an SVG element from the right panel to begin.
            </div>
          )}
        </div>

        {/* Panel rail */}
        <aside
          style={{
            width: '320px',
            maxWidth: '90vw',
            flexShrink: 0,
            borderLeft: '1px solid var(--color-border)',
            background: 'var(--color-bg-raised)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            overflowY: 'auto',
          }}
        >
          <SvgElementLibrary onInsert={handleInsert} disabled={false} />
          <div style={{ height: '1px', background: 'var(--color-border)' }} />
          <AnimationPresets
            activePreset={activePreset}
            onApplyPreset={handleApplyPreset}
            disabled={!selectedElement}
          />
          <div style={{ height: '1px', background: 'var(--color-border)' }} />
          <KeyframeTimeline
            element={selectedElement}
            durationMs={scene.meta.durationMs}
            currentTime={currentTime}
            playing={playing}
            onScrub={handleScrub}
            onAddKeyframe={handleAddKeyframe}
            onTogglePlay={handleTogglePlay}
            disabled={!selectedElement}
          />
          <div style={{ height: '1px', background: 'var(--color-border)' }} />
          <SceneStateMachinePanel
            element={selectedElement}
            state={selectedState}
            onEvent={handleStateEvent}
            onReset={handleResetState}
            disabled={!selectedElement}
          />
          <div style={{ height: '1px', background: 'var(--color-border)' }} />
          <SceneMetricsPanel scene={scene} />
          <div style={{ height: '1px', background: 'var(--color-border)' }} />
          <SceneFeedbackPanel scene={scene} />
        </aside>
      </div>

      {/* Share dialog (base64url link codec) */}
      {showShare && <SceneShareModal scene={scene} onClose={() => setShowShare(false)} />}

      {/* Starter-scene library with one-click remix */}
      {showLibrary && <SceneLibraryPanel onRemix={handleRemix} onClose={() => setShowLibrary(false)} />}

      {/* Scene gallery */}
      {showGallery && (<SceneGalleryPanel open scene={scene} onRemix={handleRemix} onClose={() => setShowGallery(false)} />)}

      {/* Scene accessibility auditor (score, issues, reduced-motion advice) */}
      {showA11y && <SceneA11yPanel scene={scene} onClose={() => setShowA11y(false)} />}

      {/* Export formats (React/Framer, Cursor, Lottie, GSAP, embed, SVG) */}
      {showExport && (
        <SceneExportMenu scene={scene} onClose={() => setShowExport(false)} onExported={handleExported} />
      )}

      {/* Website URL import */}
      {showUrlImport && (
        <SceneUrlImportPanel
          onImported={handleImported}
          onClose={() => setShowUrlImport(false)}
        />
      )}

      {/* Scenes tour (first-run onboarding) */}
      {showTour && <ScenesTour onDismiss={handleCloseTour} />}
    </div>
  );
}