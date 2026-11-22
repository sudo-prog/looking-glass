import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChartBar, Trash } from '@phosphor-icons/react';
import { loadEvents, clearEvents } from '../lib/analytics/usageStore.js';
import { summarize, formatDuration } from '../lib/analytics/usageInsights.js';

const EMPTY_SUMMARY = {
  totalEvents: 0, validEvents: 0, droppedEvents: 0,
  mostUsedAnimations: [], mostUsedStyles: [], mostUsedBlockTypes: [],
  sessions: 0, totalTimeMs: 0, timeByKindMs: {}, firstSeen: null, lastSeen: null,
};

const headingStyle = {
  fontSize: '10px', fontWeight: 600, color: 'var(--text-disabled)',
  letterSpacing: '0.08em', marginTop: '6px',
};

const rowStyle = {
  display: 'flex', justifyContent: 'space-between', fontSize: '10px',
  color: 'var(--text-primary)', fontFamily: 'var(--font-mono)',
};

const emptyStyle = { fontSize: '10px', color: 'var(--text-disabled)' };

const clearBtnStyle = (confirming) => ({
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
  minHeight: '44px', minWidth: '44px', padding: '8px 16px',
  borderRadius: '10px', border: '1px solid var(--color-border)',
  background: confirming ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.06)',
  color: 'var(--text-primary)', cursor: 'pointer',
  fontFamily: 'var(--font-ui)', fontSize: '12px',
});

export default function UsageInsightsPanel() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [confirming, setConfirming] = useState(false);
  const confirmTimerRef = useRef(null);

  const refresh = useCallback(() => {
    setSummary(summarize(loadEvents()));
  }, []);

  useEffect(() => {
    refresh();
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, [refresh]);

  const handleClear = useCallback(() => {
    if (!confirming) {
      setConfirming(true);
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = setTimeout(() => setConfirming(false), 3000);
      return;
    }
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    setConfirming(false);
    clearEvents();
    refresh();
  }, [confirming, refresh]);

  const formatSeen = (ts) => (ts === null ? '—' : new Date(ts).toLocaleString());

  const renderTopList = (list) => {
    if (!Array.isArray(list) || list.length === 0) {
      return <div style={emptyStyle}>None recorded yet.</div>;
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {list.slice(0, 5).map(item => (
          <div key={String(item.id)} style={rowStyle}>
            <span>{String(item.id)}</span>
            <span style={{ color: 'var(--text-secondary)' }}>{item.count}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="lg-usage-insights" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ fontSize: '10px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        Local-only usage insights. Data stays in your browser; nothing is sent anywhere.
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
        <StatBox label="Total events" value={summary.totalEvents} />
        <StatBox label="Sessions" value={summary.sessions} />
        <StatBox label="Time spent" value={formatDuration(summary.totalTimeMs)} />
        <StatBox label="First seen" value={formatSeen(summary.firstSeen)} />
        <StatBox label="Last seen" value={formatSeen(summary.lastSeen)} />
      </div>

      <div style={headingStyle}>TOP ANIMATIONS</div>
      {renderTopList(summary.mostUsedAnimations)}

      <div style={headingStyle}>TOP STYLES</div>
      {renderTopList(summary.mostUsedStyles)}

      <div style={headingStyle}>TOP BLOCK TYPES</div>
      {renderTopList(summary.mostUsedBlockTypes)}

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
        <button
          onClick={handleClear}
          aria-label={confirming ? 'Confirm clear usage insights' : 'Clear usage insights'}
          style={clearBtnStyle(confirming)}
        >
          <Trash size={14} /> {confirming ? 'Confirm clear' : 'Clear'}
        </button>
      </div>
    </div>
  );
}

function StatBox({ label, value }) {
  const boxStyle = {
    padding: '10px', borderRadius: '10px', border: '1px solid var(--color-border)',
    background: 'rgba(255,255,255,0.03)', display: 'flex', flexDirection: 'column', gap: '4px',
  };
  const labelStyle = {
    fontSize: '9px', color: 'var(--text-disabled)',
    letterSpacing: '0.08em', textTransform: 'uppercase',
  };
  const valueStyle = { fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' };
  return (
    <div style={boxStyle}>
      <span style={labelStyle}>{label}</span>
      <span style={valueStyle}>{value}</span>
    </div>
  );
}
