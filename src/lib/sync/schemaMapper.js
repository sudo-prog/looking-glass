// src/lib/sync/schemaMapper.js
// Maps between IndexedDB item shape and Supabase row shape
// Pure functions, unit-testable, no network

import { ITEM_TYPES } from '../../data/schema.js';

/**
 * Map IndexedDB item to Supabase row
 * @param {Object} item - Item from IndexedDB
 * @returns {Object} Row for Supabase
 */
export function toSupabase(item) {
  return {
    id: item.id,
    canvas_id: item.canvas_id,
    user_id: item.user_id,
    type: item.type,
    x: item.x,
    y: item.y,
    payload: JSON.stringify({
      content: item.content,
      meta: item.meta,
      style: item.style
    }),
    updated_at: new Date(item.updated_at).toISOString()
  };
}

/**
 * Map Supabase row to IndexedDB item
 * @param {Object} row - Row from Supabase
 * @returns {Object} Item for IndexedDB
 */
export function fromSupabase(row) {
  let payload = {};
  try {
    payload = JSON.parse(row.payload);
  } catch (e) {
    console.warn('Failed to parse payload:', e);
    payload = {};
  }

  return {
    id: row.id,
    canvas_id: row.canvas_id,
    user_id: row.user_id,
    type: row.type,
    x: row.x,
    y: row.y,
    content: payload.content || {
      title: '',
      description: '',
      url: null,
      image_url: null,
      text: null,
      file_path: null,
      embed_html: null
    },
    meta: payload.meta || {
      source: 'manual',
      tags: [],
      color: null,
      pinned: false,
      archived: false,
      group_id: null,
      twitter_id: null,
      domain: null,
      read_at: null,
      fetch_status: 'pending'
    },
    style: payload.style || {
      background: null,
      text_color: null,
      font_size: null,
      opacity: 1
    },
    updated_at: new Date(row.updated_at).getTime()
  };
}

/**
 * Map IndexedDB canvas to Supabase canvas row
 * @param {Object} canvas - Canvas from IndexedDB
 * @returns {Object} Row for Supabase canvases table
 */
export function canvasToSupabase(canvas) {
  return {
    id: canvas.id,
    user_id: canvas.user_id,
    title: canvas.name,
    viewport: JSON.stringify(canvas.viewport || { x: 0, y: 0, scale: 1 }),
    version: canvas.version || 0,
    updated_at: new Date(canvas.updated_at || Date.now()).toISOString()
  };
}

/**
 * Map Supabase canvas row to IndexedDB canvas
 * @param {Object} row - Row from Supabase canvases table
 * @returns {Object} Canvas for IndexedDB
 */
export function canvasFromSupabase(row) {
  let viewport = { x: 0, y: 0, scale: 1 };
  try {
    viewport = JSON.parse(row.viewport);
  } catch (e) {
    console.warn('Failed to parse viewport:', e);
  }

  return {
    id: row.id,
    user_id: row.user_id,
    name: row.title,
    viewport: viewport,
    version: row.version || 0,
    updated_at: new Date(row.updated_at || Date.now()).getTime()
  };
}