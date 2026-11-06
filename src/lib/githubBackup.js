import { store } from '../data/store.js';

export const GITHUB_BACKUP_CONFIG_KEY = 'lg_github_backup_config';

export function readBackupConfig() {
  try {
    const raw = localStorage.getItem(GITHUB_BACKUP_CONFIG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn('[LG backup] ignoring corrupt config:', e.message);
    return {};
  }
}

// NOTE: the PAT is kept in localStorage (opt-in, single-user client-side app). It is never
// bundled into the build and never logged. Threat model: any XSS on this origin could read it.
export function writeBackupConfig(cfg) {
  try {
    localStorage.setItem(GITHUB_BACKUP_CONFIG_KEY, JSON.stringify(cfg));
    return true;
  } catch (e) {
    console.warn('[LG backup] could not persist config:', e.message);
    return false;
  }
}

export function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let base64 = '';
  for (let i = 0; i < bytes.length; i += 12) {
    base64 += btoa(String.fromCharCode(...bytes.subarray(i, i + 12)));
  }
  return base64;
}

export async function buildBackupPayload() {
  const canvases = await store.listCanvases();
  const canvasesData = await Promise.all(
    canvases.map(async (canvas) => {
      const canvasId = canvas && canvas.id !== undefined ? canvas.id : canvas;
      const items = await store.exportCanvas(canvasId);
      return { canvasId, items };
    })
  );
  return { version: 1, exportedAt: new Date().toISOString(), canvases: canvasesData };
}

export async function backupToGitHub(cfg, payloadString) {
  const segments = String(cfg.path || '').split('/').map(encodeURIComponent).join('/');
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}` +
    `/contents/${segments}?ref=${encodeURIComponent(cfg.branch)}`;
  let sha = null;
  try {
    const getResp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' },
    });
    if (getResp.status === 404) {
      sha = null;
    } else if (!getResp.ok) {
      return { ok: false, status: getResp.status, error: getResp.statusText };
    } else {
      sha = (await getResp.json()).sha;
    }
  } catch (e) {
    return { ok: false, error: e.message };
  }

  try {
    const putResp = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
        Accept: 'application/vnd.github+json',
      },
      body: JSON.stringify({
        message: 'Backup payload',
        content: toBase64Utf8(payloadString),
        branch: cfg.branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (!putResp.ok) {
      const data = await putResp.json().catch(() => ({}));
      return { ok: false, status: putResp.status, error: data.message || putResp.statusText };
    }
    const putData = await putResp.json();
    return { ok: true, status: putResp.status, sha: putData.sha || sha, url, error: null };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function runBackup() {
  const cfg = readBackupConfig();
  if (!cfg.owner || !cfg.repo || !cfg.token || !cfg.branch || !cfg.path) {
    return { ok: false, error: 'not configured' };
  }
  try {
    const payload = await buildBackupPayload();
    return await backupToGitHub(cfg, JSON.stringify(payload));
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export function scheduleAutoBackup() {
  let timer = null;
  return () => {
    if (!readBackupConfig().enabled) return;
    clearTimeout(timer);
    timer = setTimeout(() => runBackup(), 5000);
  };
}
