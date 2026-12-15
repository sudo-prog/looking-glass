/**
 * LOOKING GLASS — Folder Settings Section
 *
 * Settings tab that configures the folder card and creates new folders.
 *
 * The editor surface mirrors the React Bits Folder component exactly
 * (https://reactbits.dev/components/folder):
 *
 *   preset · mode · variant · layout · content · color · paperColor ·
 *   label · tabPosition · openOn · size · frost · tilt · speed · bounce ·
 *   peek · intro · draggable · zoomOnClick · theme
 *
 * Changes are persisted (lg-folder-config) and become the defaults for
 * every folder created afterwards. Selecting an existing folder on the
 * canvas lets you re-style that folder in place.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { FolderSimple, Plus, ArrowCounterClockwise } from '@phosphor-icons/react';
import {
  FOLDER_STYLE_DEFAULTS, FOLDER_STYLE_PRESETS, getFolderStyle,
} from '../data/schema.js';
import { loadFolderConfig, saveFolderConfig, applyFolderPreset } from '../utils/folderConfig.js';

const sLabel = {
  fontFamily: 'var(--font-ui)', fontSize: '11px',
  color: 'var(--text-secondary)', letterSpacing: '0.04em',
};

const textInputStyle = {
  width: '100%', padding: '7px 10px', minHeight: '44px', borderRadius: '8px',
  border: '1px solid var(--color-border)', background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: '11px',
  outline: 'none', marginTop: '4px', boxSizing: 'border-box',
};

const selStyle = {
  width: '100%', padding: '7px 10px', minHeight: '44px', borderRadius: '8px',
  border: '1px solid var(--color-border)', background: 'rgba(255,255,255,0.05)',
  color: 'var(--text-primary)', fontFamily: 'var(--font-ui)', fontSize: '11px',
  outline: 'none', marginTop: '4px', cursor: 'pointer', appearance: 'none',
};

const actBtnStyle = {
  display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px',
  minHeight: '44px', minWidth: '44px', borderRadius: '10px',
  border: '1px solid var(--color-border)', background: 'transparent',
  color: 'var(--text-secondary)', cursor: 'pointer',
  fontFamily: 'var(--font-ui)', fontSize: '12px', textAlign: 'left',
};

const previewBtnStyle = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  minHeight: '34px', padding: '0 10px', borderRadius: '8px',
  border: '1px solid var(--color-border)', background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-secondary)', cursor: 'pointer',
  fontFamily: 'var(--font-ui)', fontSize: '10px',
};

function Section({ title, children }) {
  return (
    <div className="lg-settings-section">
      <div style={{
        fontFamily: 'var(--font-ui)', fontSize: '10px', letterSpacing: '0.14em',
        textTransform: 'uppercase', color: 'var(--text-disabled)', marginBottom: '8px',
      }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {children}
      </div>
    </div>
  );
}

function SelectRow({ label, value, options, onChange }) {
  return (
    <div>
      <span style={sLabel}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={selStyle}>
        {options.map((o) => (
          <option key={o.value} value={o.value} style={{ background: '#181818', color: '#fff' }}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ColorRow({ label, value, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={sLabel}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <input
          type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)}
          style={{ width: '44px', height: '44px', minWidth: '44px', minHeight: '44px', border: 'none', padding: 0, cursor: 'pointer', borderRadius: '6px', background: 'none' }}
        />
        <input
          type="text" value={value} onChange={(e) => onChange(e.target.value)}
          style={{ ...textInputStyle, width: '86px', marginTop: 0 }}
        />
      </div>
    </div>
  );
}

function SliderRow({ label, value, min, max, step, onChange, format }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={sLabel}>{label}</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--text-disabled)' }}>
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ width: '100%' }}
      />
    </div>
  );
}

function ToggleRow({ label, enabled, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={sLabel}>{label}</span>
      <button
        onClick={() => onChange(!enabled)}
        aria-pressed={enabled}
        aria-label={label}
        style={{
          width: '44px', height: '44px', minWidth: '44px', minHeight: '44px', borderRadius: '22px',
          border: 'none', background: enabled ? 'var(--color-accent, #8B5CF6)' : 'rgba(255,255,255,0.10)',
          cursor: 'pointer', position: 'relative', transition: 'background 0.15s',
        }}
      >
        <span style={{
          position: 'absolute', top: '13px', left: enabled ? '22px' : '4px',
          width: '18px', height: '18px', borderRadius: '50%', background: '#fff',
          transition: 'left 0.15s',
        }} />
      </button>
    </div>
  );
}

/**
 * @param {object} props
 * @param {Function} props.onCreateFolder  (style) => void — creates a folder with the given style
 * @param {Array} props.folders            Folder items on the current canvas (for re-styling)
 * @param {Function} props.onRestyleFolder (folderId, style) => void
 */
export function FolderSettingsSection({ onCreateFolder, folders = [], onRestyleFolder }) {
  const [config, setConfig] = useState(() => loadFolderConfig());
  const [targetId, setTargetId] = useState('');
  const [saved, setSaved] = useState(false);

  // Load the selected folder's style into the editor when the target changes.
  useEffect(() => {
    if (!targetId) return;
    const folder = folders.find((f) => f.id === targetId);
    if (folder) setConfig(getFolderStyle(folder.style?.folder));
  }, [targetId, folders]);

  const update = useCallback((partial) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      saveFolderConfig(next);
      return next;
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  }, []);

  const usePreset = useCallback((name) => {
    setConfig((prev) => {
      const next = applyFolderPreset(prev, name);
      saveFolderConfig(next);
      return next;
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  }, []);

  const reset = useCallback(() => {
    const next = { ...FOLDER_STYLE_DEFAULTS };
    saveFolderConfig(next);
    setConfig(next);
    setTargetId('');
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  }, []);

  const createFolder = useCallback(() => {
    onCreateFolder?.({ ...config });
  }, [config, onCreateFolder]);

  const applyToTarget = useCallback(() => {
    if (!targetId) return;
    onRestyleFolder?.(targetId, { ...config });
  }, [targetId, config, onRestyleFolder]);

  return (
    <>
      <Section title="PRESETS">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {Object.keys(FOLDER_STYLE_PRESETS).map((name) => (
            <button key={name} style={previewBtnStyle} onClick={() => usePreset(name)}>
              {name}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button style={actBtnStyle} onClick={createFolder}>
            <Plus size={14} /> New folder with these settings
          </button>
          <button style={actBtnStyle} onClick={reset}>
            <ArrowCounterClockwise size={14} /> Reset to defaults
          </button>
          {saved && (
            <span style={{
              alignSelf: 'center', fontFamily: 'var(--font-ui)', fontSize: '11px',
              color: 'var(--color-accent, #8B5CF6)',
            }}>
              Saved
            </span>
          )}
        </div>
      </Section>

      {folders.length > 0 && (
        <Section title="TARGET FOLDER">
          <SelectRow
            label="Edit an existing folder"
            value={targetId}
            onChange={setTargetId}
            options={[
              { value: '', label: '— new folder defaults —' },
              ...folders.map((f) => ({
                value: f.id,
                label: `${f.content?.title || 'Folder'} (${(f.meta?.child_items || []).length})`,
              })),
            ]}
          />
          {targetId && (
            <button style={actBtnStyle} onClick={applyToTarget}>
              <FolderSimple size={14} /> Apply these settings to the selected folder
            </button>
          )}
        </Section>
      )}

      <Section title="APPEARANCE">
        <SelectRow
          label="Mode"
          value={config.mode}
          onChange={(v) => update({ mode: v })}
          options={[
            { value: 'book', label: 'Book — cover swings open' },
            { value: 'flap', label: 'Flap — front drops open' },
          ]}
        />
        <SelectRow
          label="Variant"
          value={config.variant}
          onChange={(v) => update({ variant: v })}
          options={[
            { value: 'glass', label: 'Glass' },
            { value: 'solid', label: 'Solid' },
            { value: 'matte', label: 'Matte' },
          ]}
        />
        <SelectRow
          label="Content"
          value={config.content}
          onChange={(v) => update({ content: v })}
          options={[
            { value: 'photos', label: 'Photos' },
            { value: 'documents', label: 'Documents' },
          ]}
        />
        <SelectRow
          label="Layout"
          value={config.layout}
          onChange={(v) => update({ layout: v })}
          options={[
            { value: 'spread', label: 'Spread' },
            { value: 'stack', label: 'Stack' },
            { value: 'row', label: 'Row' },
          ]}
        />
        <SelectRow
          label="Tab position"
          value={config.tabPosition}
          onChange={(v) => update({ tabPosition: v })}
          options={[
            { value: 'left', label: 'Left' },
            { value: 'center', label: 'Center' },
            { value: 'right', label: 'Right' },
          ]}
        />
        <ColorRow label="Colour" value={config.color} onChange={(v) => update({ color: v })} />
        <ColorRow label="Paper colour" value={config.paperColor} onChange={(v) => update({ paperColor: v })} />
        <div>
          <span style={sLabel}>Label</span>
          <input
            type="text" value={config.label}
            onChange={(e) => update({ label: e.target.value })}
            placeholder="Folder name on the tab"
            style={textInputStyle}
          />
        </div>
        <SelectRow
          label="Theme"
          value={config.theme}
          onChange={(v) => update({ theme: v })}
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
        />
      </Section>

      <Section title="BEHAVIOUR">
        <SelectRow
          label="Open on"
          value={config.openOn}
          onChange={(v) => update({ openOn: v })}
          options={[
            { value: 'click', label: 'Click' },
            { value: 'hover', label: 'Hover' },
          ]}
        />
        <ToggleRow label="Peek" enabled={config.peek} onChange={(v) => update({ peek: v })} />
        <ToggleRow label="Intro animation" enabled={config.intro} onChange={(v) => update({ intro: v })} />
        <ToggleRow label="Draggable pages" enabled={config.draggable} onChange={(v) => update({ draggable: v })} />
        <ToggleRow label="Zoom on click" enabled={config.zoomOnClick} onChange={(v) => update({ zoomOnClick: v })} />
        <ToggleRow
          label="Close on outside click"
          enabled={config.closeOnOutsideClick}
          onChange={(v) => update({ closeOnOutsideClick: v })}
        />
      </Section>

      <Section title="MOTION">
        <SliderRow
          label="Size" value={config.size} min={0.6} max={1.6} step={0.05}
          onChange={(v) => update({ size: v })}
          format={(v) => `${v.toFixed(2)}×`}
        />
        <SliderRow
          label="Frost" value={config.frost} min={0} max={1} step={0.05}
          onChange={(v) => update({ frost: v })}
          format={(v) => v.toFixed(2)}
        />
        <SliderRow
          label="Tilt" value={config.tilt} min={0} max={1.5} step={0.05}
          onChange={(v) => update({ tilt: v })}
          format={(v) => v.toFixed(2)}
        />
        <SliderRow
          label="Speed" value={config.speed} min={0.2} max={3} step={0.1}
          onChange={(v) => update({ speed: v })}
          format={(v) => `${v.toFixed(1)}×`}
        />
        <SliderRow
          label="Bounce" value={config.bounce} min={0} max={1} step={0.05}
          onChange={(v) => update({ bounce: v })}
          format={(v) => v.toFixed(2)}
        />
      </Section>
    </>
  );
}

export default FolderSettingsSection;
