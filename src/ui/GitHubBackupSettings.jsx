import React, { useState, useEffect, useCallback } from 'react';
import { Push, CloudUpload } from '@phosphor-icons/react';
import { readBackupConfig, writeBackupConfig, runBackup } from '../lib/githubBackup';

const INPUT_STYLE = {
  width: '100%',
  padding: '7px 10px',
  minHeight: '44px',
  borderRadius: '8px',
  border: '1px solid var(--color-border)',
  background: 'rgba(255,255,255,0.04)',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-mono)',
  fontSize: '11px',
  outline: 'none',
  boxSizing: 'border-box',
};

export default function GitHubBackupSettings() {
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [branch, setBranch] = useState('main');
  const [path, setPath] = useState('looking-glass-backup/canvas.json');
  const [token, setToken] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const cfg = readBackupConfig();
    setOwner(cfg.owner || '');
    setRepo(cfg.repo || '');
    setBranch(cfg.branch || 'main');
    setPath(cfg.path || 'looking-glass-backup/canvas.json');
    setEnabled(cfg.enabled || false);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => {
      runBackup();
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [enabled]);

  const handleSave = useCallback(() => {
    writeBackupConfig({ owner, repo, branch, path, token, enabled });
    setStatus({ ok: true, status: 0, sha: null, error: null, saved: true });
  }, [owner, repo, branch, path, token, enabled]);

  const handleBackupNow = useCallback(async () => {
    setBusy(true);
    const result = await runBackup();
    setBusy(false);
    setStatus(result);
  }, []);

  const statusColor = status && status.ok ? 'var(--color-accent)' : 'var(--color-danger, #ef4444)';
  const statusText = status
    ? status.ok
      ? `Backup OK · sha ${status.sha || 'unknown'}`
      : `Backup failed · ${status.error || 'unknown error'}`
    : 'Never run';

  return (
    <div className="lg-github-backup">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Client-side backup of your Looking Glass data to GitHub using a personal access token. Data never
          leaves your browser except to api.github.com.
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '44px', cursor: 'pointer' }}>
          <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} style={{ minHeight: '44px', minWidth: '44px' }} />
          <span style={{ fontSize: '11px', color: 'var(--text-primary)' }}>Enable auto-backup</span>
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <input type="text" value={owner} onChange={e => setOwner(e.target.value)} placeholder="owner" style={INPUT_STYLE} aria-label="GitHub owner" />
          <input type="text" value={repo} onChange={e => setRepo(e.target.value)} placeholder="repo" style={INPUT_STYLE} aria-label="GitHub repo" />
          <input type="text" value={branch} onChange={e => setBranch(e.target.value)} placeholder="main" style={INPUT_STYLE} aria-label="GitHub branch" />
          <input type="text" value={path} onChange={e => setPath(e.target.value)} placeholder="looking-glass-backup/canvas.json" style={INPUT_STYLE} aria-label="Backup path" />
        </div>

        <input
          type="password"
          value={token}
          onChange={e => setToken(e.target.value)}
          placeholder="GitHub personal access token (repo scope)"
          style={INPUT_STYLE}
          aria-label="GitHub personal access token"
        />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button onClick={handleSave} style={{ ...btnStyle, flex: '1 1 40%' }}>Save</button>
          <button onClick={handleBackupNow} disabled={busy} style={{ ...btnStyle, flex: '1 1 40%', opacity: busy ? 0.6 : 1 }}>Backup now</button>
        </div>

        <div style={{ fontSize: '10px', color: statusColor, padding: '6px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--color-border)' }}>
          {statusText}
        </div>
      </div>
    </div>
  );
}

const btnStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  minHeight: '44px',
  minWidth: '44px',
  padding: '8px 16px',
  borderRadius: '10px',
  border: '1px solid var(--color-border)',
  background: 'rgba(255,255,255,0.06)',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
  fontSize: '12px',
};
