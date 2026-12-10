// src/lib/scenes/sceneShare.js
import { validateScene } from '../sceneSchema.js';

export function textToBase64Url(str) {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function base64UrlToText(b64) {
  return decodeURIComponent(escape(atob(b64.replace(/-/g, '+').replace(/_/g, '/'))));
}

export function encodeScene(scene) {
  return 'lg1.' + textToBase64Url(JSON.stringify(scene));
}

export function decodeScene(code) {
  if (typeof code !== 'string') {
    return { ok: false, error: 'Code must be a string' };
  }
  
  let raw = code;
  if (raw.startsWith('lg1.')) {
    raw = raw.slice(4);
  }
  
  try {
    const scene = JSON.parse(base64UrlToText(raw));
    const result = validateScene(scene);
    return result.ok ? { ok: true, scene } : { ok: false, error: 'Invalid scene' };
  } catch (e) {
    return { ok: false, error: 'Invalid base64' };
  }
}

export function buildShareUrl(scene, base) {
  const code = encodeScene(scene);
  const url = new URL(base || window.location.href);
  url.hash = `#scene=${code}`;
  return url.toString();
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(String(value));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

export function resolveSiteBase(explicitBase) {
  if (explicitBase && isHttpUrl(explicitBase)) return String(explicitBase);
  const envBase = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SITE_URL
    : '';
  if (envBase && isHttpUrl(envBase)) return String(envBase);
  if (typeof window !== 'undefined' && window.location) {
    return window.location.origin + window.location.pathname;
  }
  return '';
}

export function buildPreviewUrl(scene, base) {
  const code = encodeScene(scene);
  const root = resolveSiteBase(base);
  const trimmed = root.replace(/\/+$/, '');
  if (!trimmed) return '#scene=' + code;
  return trimmed + '#scene=' + code;
}

export function readSceneFromUrl(url) {
  try {
    const urlObj = new URL(url);
    const hash = urlObj.hash;
    
    if (!hash.startsWith('#scene=')) {
      return { ok: false, error: 'No scene parameter found' };
    }
    
    const b64 = hash.slice(7);
    if (!b64) {
      return { ok: false, error: 'Empty scene parameter' };
    }
    
    // Strip any lg1. prefix so base64 decoding works
    const cleanB64 = b64.startsWith('lg1.') ? b64.slice(4) : b64;
    
    const sceneString = base64UrlToText(cleanB64);
    const scene = JSON.parse(sceneString);
    const result = validateScene(scene);
    return result.ok ? { ok: true, scene } : { ok: false, error: 'Invalid scene' };
  } catch (e) {
    return { ok: false, error: 'Invalid URL' };
  }
}