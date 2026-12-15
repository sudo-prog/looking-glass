/**
 * LOOKING GLASS — Export Dialog
 *
 * BUG FIX: Markdown export now strips HTML tags from note text before writing
 * to the .md file. Previously, raw Tiptap HTML tags were written into markdown.
 *
 * C6: Ported PNG/PDF export buttons from vanilla ExportDialog.js.
 */
import React, { useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { useStore } from '../../store/useStore.js';
import { exportToPNG, downloadPNG } from './pngExport.js';
import { exportToPDF, downloadPDF } from './pdfExport.js';
import { exportToMarkdown } from './markdownExport.js';

export function ExportDialog({ onClose }) {
  const [exporting, setExporting] = useState(false);
  const [pngScale, setPngScale] = useState(2);
  const [pdfOrientation, setPdfOrientation] = useState('landscape');
  const worldRef = useRef(null);
  const exportData = useStore((s) => s.exportData);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const data     = await exportData();
      const allItems = data.canvases?.[0]?.items || data.items || [];
      let content, filename, mimeType;

      if (format === 'json') {
        content  = JSON.stringify(data, null, 2);
        filename = `looking-glass-export-${Date.now()}.json`;
        mimeType = 'application/json';
      } else if (format === 'markdown') {
        // The shared exporter: frontmatter, canvas headings, type badges,
        // links, image references and tags. Note bodies are Tiptap HTML,
        // so it strips the tags before writing them into Markdown.
        const result = await exportToMarkdown({
          canvases: [{ name: data.canvases?.[0]?.name || 'Canvas', items: allItems }],
          format: { includeMetadata: true, includeImages: true, includeLinks: true },
        });
        if (!result.ok) {
          toast.error('Markdown export failed: ' + (result.error || 'Unknown error'));
          setExporting(false);
          return;
        }
        content  = result.markdown;
        filename = `looking-glass-export-${Date.now()}.md`;
        mimeType = 'text/markdown';
      } else if (format === 'png') {
        const worldEl = document.querySelector('[data-glass-surface="canvas-world"]') || document.querySelector('.canvas-world');
        if (!worldEl) {
          toast.error('PNG export: canvas element not found');
          setExporting(false);
          return;
        }
        const result = await exportToPNG({
          worldEl,
          scale: pngScale,
          filename: `looking-glass-canvas-${Date.now()}.png`,
        });
        if (result.ok && result.blob) {
          downloadPNG(result.blob, `looking-glass-canvas-${Date.now()}.png`);
        } else {
          toast.error('PNG export failed: ' + (result.error || 'Unknown error'));
        }
        onClose();
        setExporting(false);
        return;
      } else if (format === 'pdf') {
        const canvasId = useStore.getState().canvasId;
        const canvasName = useStore.getState().canvasName || 'Canvas';
        const canvases = [{ name: canvasName, items: allItems }];
        const result = await exportToPDF({
          canvases,
          orientation: pdfOrientation,
          filename: `looking-glass-export-${Date.now()}.pdf`,
        });
        if (result.ok && result.blob) {
          downloadPDF(result.blob, `looking-glass-export-${Date.now()}.pdf`);
        } else {
          toast.error('PDF export failed: ' + (result.error || 'Unknown error'));
        }
        onClose();
        setExporting(false);
        return;
      } else {
        return;
      }

      const blob = new Blob([content], { type: mimeType });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      console.error('[LG] Export failed:', err);
      toast.error('Export failed: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 'calc(16px + env(safe-area-inset-top))', paddingRight: 'calc(16px + env(safe-area-inset-right))', paddingBottom: 'calc(16px + env(safe-area-inset-bottom))', paddingLeft: 'calc(16px + env(safe-area-inset-left))', background: 'rgba(0,0,0,0.5)' }}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: 'min(420px, 100%)', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', display: 'flex', flexDirection: 'column', background: 'var(--color-bg-raised)', color: 'var(--text-primary)', borderRadius: '12px', boxShadow: '0 10px 40px rgba(0,0,0,0.4)' }}>
        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2>Export Data</h2>
          <button className="modal-close" onClick={onClose} style={{ minHeight: '44px', minWidth: '44px' }}>✕</button>
        </div>
        <div className="modal-body" style={{ overflowX: 'auto' }}>
          <p>Choose export format:</p>
          <div className="export-options" style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowX: 'auto' }}>
            <button
              className="export-btn"
              onClick={() => handleExport('json')}
              disabled={exporting}
              style={{ minHeight: '44px', minWidth: '44px' }}
            >
              📄 JSON (full backup)
            </button>
            <button
              className="export-btn"
              onClick={() => handleExport('markdown')}
              disabled={exporting}
              style={{ minHeight: '44px', minWidth: '44px' }}
            >
              📝 Markdown (notes)
            </button>
            <button
              className="export-btn"
              onClick={() => handleExport('png')}
              disabled={exporting}
              style={{ minHeight: '44px', minWidth: '44px' }}
            >
              🖼️ PNG (canvas image)
            </button>
            <button
              className="export-btn"
              onClick={() => handleExport('pdf')}
              disabled={exporting}
              style={{ minHeight: '44px', minWidth: '44px' }}
            >
              📕 PDF (document)
            </button>
          </div>

          {/* PNG/PDF options */}
          <div style={{ marginTop: '16px', borderTop: '1px solid var(--color-border)', paddingTop: '12px', paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <label style={{ fontFamily: 'var(--font-ui)', fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                PNG Scale:
              </label>
              <select
                value={pngScale}
                onChange={(e) => setPngScale(Number(e.target.value))}
                style={{ background: 'var(--color-bg-raised)', color: 'var(--text-primary)', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '2px 8px', fontSize: '12px', minHeight: '44px', minWidth: '44px' }}
              >
                <option value={1}>1×</option>
                <option value={2}>2×</option>
                <option value={3}>3×</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label style={{ fontFamily: 'var(--font-ui)', fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                PDF Orientation:
              </label>
              <select
                value={pdfOrientation}
                onChange={(e) => setPdfOrientation(e.target.value)}
                style={{ background: 'var(--color-bg-raised)', color: 'var(--text-primary)', border: '1px solid var(--color-border)', borderRadius: '4px', padding: '2px 8px', fontSize: '12px', minHeight: '44px', minWidth: '44px' }}
              >
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
