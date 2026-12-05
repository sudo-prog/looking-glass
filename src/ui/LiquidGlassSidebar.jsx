import { useState, useRef, useEffect, useCallback } from 'react';
import {
  SquaresFour,
  MagnifyingGlass,
  FolderOpen,
  Tag,
  BookmarkSimple,
  Compass,
  Sparkle,
  GearSix,
  X,
  House,
  Archive,
  Hash,
  Star,
  NotePencil,
  Globe,
  Download,
  Sun,
  Moon,
  List,
} from '@phosphor-icons/react';
import { SettingsPanel } from './SettingsPanel.jsx';
import { BookmarksPanel } from './BookmarksPanel.jsx';
import { toggleTheme, isDark } from '../utils/theme';
import { loadThemeConfig, saveThemeConfig } from '../utils/themeConfig';
import './LiquidGlassSidebar.css';

// Icon map — resolves icon ID string to Phosphor component
const ICON_MAP = {
  canvas:   SquaresFour,
  search:   MagnifyingGlass,
  library:  FolderOpen,
  spaces:   Compass,
  tags:     Tag,
  ratings:  Star,
  saved:    BookmarkSimple,
  starred:  Star,
  archive:  Archive,
  home:     House,
  export:   Download,
  note:     NotePencil,
  bookmark: BookmarkSimple,
  url:      Globe,
  settings: GearSix,
};

const ICON_LABELS = {
  canvas:   'Canvas',
  search:   'Search',
  library:  'Library',
  spaces:   'Spaces',
  tags:     'Tags',
  ratings:  'Ratings',
  saved:    'Bookmarks',
  starred:  'Starred',
  archive:  'Archive',
  home:     'Home',
  export:   'Export',
  note:     'New Note',
  bookmark: 'New Bookmark',
  url:      'Add URL',
  settings: 'Settings',
};

const SECTION_FLYOUTS = {
  canvas: {
    title: 'Canvas',
    icon: SquaresFour,
    sections: [
      {
        title: 'VIEW',
        items: [
          { id: 'home',     label: 'Home',      Icon: House },
          { id: 'starred',  label: 'Starred',   Icon: Star },
          { id: 'archive',  label: 'Archive',   Icon: Archive },
        ],
      },
      {
        title: 'CREATE',
        items: [
          { id: 'note',     label: 'New Note',    Icon: NotePencil },
          { id: 'bookmark', label: 'New Bookmark', Icon: BookmarkSimple },
          { id: 'url',      label: 'Add URL',     Icon: Globe },
        ],
      },
      {
        title: 'ACTIONS',
        items: [
          { id: 'export', label: 'Export', Icon: Download },
        ],
      },
    ],
  },
  spaces: {
    title: 'Spaces',
    icon: Compass,
    sections: [
      {
        items: [
          { id: 'home',   label: 'Explore',   Icon: Compass },
          { id: 'tags',   label: 'All Tags',  Icon: Hash },
        ],
      },
    ],
  },
  tags: {
    title: 'Tags',
    icon: Tag,
    sections: [
      {
        items: [
          { id: 'tags',   label: 'Manage Tags', Icon: Hash },
        ],
      },
    ],
  },
  ratings: {
    title: 'Ratings',
    icon: Star,
    sections: [
      {
        items: [
          { id: 'ratings', label: 'Filter by Rating', Icon: Star },
        ],
      },
    ],
  },
  saved: {
    title: 'Bookmarks',
    icon: BookmarkSimple,
    sections: [
      {
        items: [
          { id: 'bookmark', label: 'Open Bookmarks', Icon: BookmarkSimple },
        ],
      },
    ],
  },
  search: {
    title: 'Search',
    icon: MagnifyingGlass,
    sections: [
      {
        items: [
          { id: 'search', label: 'Open Search', Icon: MagnifyingGlass },
        ],
      },
    ],
  },
  library: {
    title: 'Library',
    icon: FolderOpen,
    sections: [
      {
        items: [
          { id: 'library',  label: 'Browse Library', Icon: FolderOpen },
          { id: 'immich',   label: 'Immich Archive', Icon: Archive },
          { id: 'versions', label: 'Version History', Icon: List },
          { id: 'tokens',   label: 'Design Tokens',  Icon: Sparkle },
        ],
      },
    ],
  },
};

export default function LiquidGlassSidebar({
  onSpacesOpen, onTagsOpen, onRatingsOpen, onAIOrganise, onAISummarise, onSearch, onAddNote,
  onAddUrl, onExport, onImmichOpen, onVersionsOpen, onTokensOpen, onShortcutsOpen,
}) {
  const [collapsed, setCollapsed] = useState(true);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [activeItem, setActiveItem] = useState('canvas');
  const [showSettings, setShowSettings] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [activeFlyout, setActiveFlyout] = useState(null);
  const [dark, setDark] = useState(isDark());
  const [menuIcons, setMenuIcons] = useState([]);
  const [draggingIndex, setDraggingIndex] = useState(null);
  const [longPressItem, setLongPressItem] = useState(null);
  const [showRemove, setShowRemove] = useState({});
  const sidebarRef = useRef(null);
  const dragOverIndex = useRef(null);
  const longPressTimer = useRef(null);
  const touchStartY = useRef(null);
  const [isMobile, setIsMobile] = useState(false);

  // Load menu icon order from theme config
  useEffect(() => {
    const cfg = loadThemeConfig();
    const order = cfg.menuIconOrder || [];
    setMenuIcons(order.filter(id => id !== 'settings'));
  }, []);

  // Listen for theme changes
  useEffect(() => {
    const handler = () => setDark(isDark());
    window.addEventListener('theme-change', handler);
    return () => window.removeEventListener('theme-change', handler);
  }, []);

  // Toggle a body class while the mobile bottom nav is open so the floating
  // toolbar (which occupies the same bottom strip) can be hidden to stop it
  // from intercepting taps meant for the nav items.
  useEffect(() => {
    const open = isMobile && mobileExpanded;
    document.body.classList.toggle('lg-mobile-menu-open', open);
    return () => document.body.classList.remove('lg-mobile-menu-open');
  }, [isMobile, mobileExpanded]);

  // Mobile detection
  useEffect(() => {
    const mq = matchMedia('(max-width: 767px)');
    const handler = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Wire to WebGPU glass renderer on mount
  useEffect(() => {
    if (!sidebarRef.current) return;
    window.dispatchEvent(new CustomEvent('glass-surface-mount', {
      detail: {
        id: 'sidebar',
        element: sidebarRef.current,
        uniforms: {
          dark:  { refractionStrength: 0.22, blurRadius: 20, specularIntensity: 0.30, shadowIntensity: 0.15 },
          light: { refractionStrength: 0.18, blurRadius: 20, specularIntensity: 0.50, shadowIntensity: 0.10 },
        },
      },
    }));
  }, []);

  // Re-announce the glass surface whenever the mobile bottom bar expands
  useEffect(() => {
    if (!isMobile || !mobileExpanded) return;
    if (!sidebarRef.current) return;
    window.dispatchEvent(new CustomEvent('glass-surface-mount', {
      detail: { surface: 'toolbar', id: 'sidebar', element: sidebarRef.current },
    }));
  }, [isMobile, mobileExpanded]);

  const handleThemeToggle = useCallback(() => {
    const newDark = !dark;
    toggleTheme(newDark ? 'dark' : 'light');
    setDark(newDark);
  }, [dark]);

  const handleFabClick = useCallback(() => {
    if (isMobile) {
      // On mobile: toggle the bottom nav bar open/closed
      setMobileExpanded((prev) => !prev);
      setCollapsed(false);
    } else {
      setCollapsed(false);
      setMobileExpanded(true);
    }
  }, [isMobile]);

  const closeMobile = useCallback(() => {
    setMobileExpanded(false);
    setCollapsed(true);
  }, []);

  const handleTouchStart = useCallback((e) => {
    if (!isMobile || !mobileExpanded) return;
    touchStartY.current = e.touches[0].clientY;
  }, [isMobile, mobileExpanded]);

  const handleTouchEnd = useCallback((e) => {
    if (!isMobile || !mobileExpanded) return;
    if (touchStartY.current === null) return;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    touchStartY.current = null;
    if (deltaY > 60) closeMobile();
  }, [isMobile, mobileExpanded, closeMobile]);

  const handleNavClick = useCallback((id) => {
    setActiveItem(id);
    setActiveFlyout(id);

    if (id === 'spaces')            onSpacesOpen?.();
    else if (id === 'saved' || id === 'bookmark') setShowBookmarks(true);
    else if (id === 'search')       onSearch?.();
    else if (id === 'library')      onSearch?.();
    else if (id === 'tags')         onTagsOpen?.();
    else if (id === 'ratings')      onRatingsOpen?.();
    else if (id === 'note')         onAddNote?.();
    else if (id === 'url')          onAddUrl?.('https://');
    else if (id === 'export')       onExport?.();
    else if (id === 'home')         onSpacesOpen?.();
    else if (id === 'settings')     setShowSettings(true);
    else if (id === 'immich')       onImmichOpen?.();
    else if (id === 'versions')     onVersionsOpen?.();
    else if (id === 'tokens')       onTokensOpen?.();
    else if (id === 'shortcuts')    onShortcutsOpen?.();
  }, [onSpacesOpen, onTagsOpen, onRatingsOpen, onSearch, onAddNote, onAddUrl, onExport, onImmichOpen, onVersionsOpen, onTokensOpen]);

  const handleFlyoutClick = useCallback((id) => {
    handleNavClick(id);
    setActiveFlyout(null);
  }, [handleNavClick]);

  const closeFlyout = useCallback(() => {
    setActiveFlyout(null);
  }, []);

  // ── Long press for remove mode ──
  const handlePointerDown = useCallback((e, index, id) => {
    longPressTimer.current = setTimeout(() => {
      setShowRemove(prev => ({ ...prev, [id]: true }));
      setLongPressItem(id);
      navigator.vibrate?.(20);
    }, 600);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    setShowRemove({});
    setLongPressItem(null);
  }, []);

  const handleRemoveIcon = useCallback((e, id) => {
    e.stopPropagation();
    const cfg = loadThemeConfig();
    const newOrder = menuIcons.filter(i => i !== id);
    const newRemoved = [...(cfg.removedIcons || []), id];
    cfg.menuIconOrder = newOrder;
    cfg.removedIcons = newRemoved;
    saveThemeConfig(cfg);
    setMenuIcons(newOrder);
    setShowRemove(prev => ({ ...prev, [id]: false }));
  }, [menuIcons]);

  // ── Drag to reorder ──
  const handleDragStart = useCallback((e, index) => {
    setDraggingIndex(index);
    setShowRemove({});   // clear any lingering X buttons
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  }, []);

  const handleDragOver = useCallback((e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    dragOverIndex.current = index;
  }, []);

  const handleDrop = useCallback((e, dropIndex) => {
    e.preventDefault();
    if (draggingIndex === null || draggingIndex === dropIndex) {
      setDraggingIndex(null);
      return;
    }
    const newOrder = [...menuIcons];
    const [moved] = newOrder.splice(draggingIndex, 1);
    newOrder.splice(dropIndex, 0, moved);
    setMenuIcons(newOrder);
    setDraggingIndex(null);

    // Persist
    const cfg = loadThemeConfig();
    cfg.menuIconOrder = newOrder;
    saveThemeConfig(cfg);
  }, [draggingIndex, menuIcons]);

  const handleDragEnd = useCallback(() => {
    setDraggingIndex(null);
  }, []);

  // On mobile the sidebar is a persistent bottom bar that expands into a
  // full-height sheet, so it is always mounted — `collapsed` only drives the
  // desktop FAB behaviour.
  const mobileMode = isMobile;

  // ── Collapsed (desktop only): floating glass orb ──
  if (collapsed && !mobileMode) {
    return (
      <>
        <button
          ref={sidebarRef}
          className="lg-sidebar-fab"
          onClick={handleFabClick}
          aria-label="Open menu"
          title="Menu"
        >
          <List size={22} weight="regular" />
        </button>
        <SettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)} />
        <BookmarksPanel isOpen={showBookmarks} onClose={() => setShowBookmarks(false)} />
      </>
    );
  }

  // Mobile renders the persistent bottom bar (collapsed) or the expanded
  // sheet — handled below via `expandedClass`, so no early return here.
  const isExpanded = !collapsed;
  const expandedClass = isMobile
    ? (mobileExpanded ? 'lg-sidebar--expanded' : ' lg-sidebar--collapsed'.trim())
    : (isExpanded ? 'lg-sidebar--expanded' : '');

  return (
    <>
      <style>{`
        .lg-sidebar-fab,
        .lg-sidebar__nav-item,
        .lg-sidebar__flyout-item,
        .lg-sidebar__flyout-close,
        .lg-sidebar__theme-btn,
        .lg-sidebar__settings-btn,
        .lg-sidebar__nav-theme,
        .lg-sidebar__close {
          min-height: 44px !important;
          min-width: 44px !important;
        }
        .lg-sidebar__nav {
          flex-wrap: wrap !important;
        }
        @media (max-width: 640px) {
          .lg-sidebar__nav {
            flex-direction: column !important;
          }
          .lg-sidebar__nav-item {
            width: 100% !important;
            justify-content: flex-start !important;
          }
        }
        @media (min-width: 768px) {
          .lg-sidebar--expanded {
            min-height: 100dvh !important;
          }
        }
        .lg-sidebar--expanded {
          padding-bottom: env(safe-area-inset-bottom) !important;
        }
        .lg-sidebar__flyout {
          overflow-x: auto !important;
        }
      `}</style>
      {/* Click-outside backdrop (shown on mobile while the bottom nav is open) */}
      <div
        className={`lg-sidebar-backdrop${isMobile && mobileExpanded ? ' lg-sidebar-backdrop--mobile-visible' : ''}`}
        onClick={closeMobile}
      />

      <aside
        ref={sidebarRef}
        className={`lg-sidebar ${expandedClass}${!isMobile ? ' lg-sidebar--desktop' : ''}`}
        aria-label="Looking Glass navigation"
        aria-expanded={isMobile ? mobileExpanded : isExpanded}
        data-glass-surface="toolbar"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          borderRadius: 'var(--glass-menu-radius, 24px)',
        }}
      >
        {/* ── Mobile bottom-bar header: drag handle + wordmark ── */}
        {isMobile && !mobileExpanded && (
          <button
            type="button"
            className="lg-sidebar__handle lg-sidebar__handle--collapsed"
            aria-label="Expand menu"
            aria-expanded={false}
            onClick={handleFabClick}
          >
            <span className="lg-sidebar__handle-bar" />
          </button>
        )}
        {isMobile && mobileExpanded && (
          <div className="lg-sidebar__header">
            <button
              type="button"
              className="lg-sidebar__handle"
              aria-label="Collapse menu"
              aria-expanded={true}
              onClick={closeMobile}
            >
              <span className="lg-sidebar__handle-bar" />
            </button>
            <div className="lg-sidebar__wordmark">LOOKING GLASS</div>
            <div className="lg-sidebar__section-label">Navigate</div>
            <input
              type="text"
              className="lg-sidebar__ai-input"
              placeholder="Ask AI…"
              aria-label="AI search"
              onClick={(e) => { e.stopPropagation(); onSearch?.(); }}
            />
          </div>
        )}
        {/* ── Navigation icons ── */}
        <nav className="lg-sidebar__nav" aria-label="Main navigation">
          {menuIcons.map((id, index) => {
            const Icon = ICON_MAP[id];
            const label = ICON_LABELS[id] || id;
            if (!Icon) return null;
            return (
              <button
                key={id}
                className={[
                  'lg-sidebar__nav-item',
                  activeItem === id ? 'lg-sidebar__nav-item--active' : '',
                  draggingIndex === index ? 'lg-sidebar__nav-item--dragging' : '',
                  showRemove[id] ? 'lg-sidebar__nav-item--removing' : '',
                ].filter(Boolean).join(' ')}
                onClick={() => { if (!showRemove[id]) handleNavClick(id); }}
                onPointerDown={(e) => handlePointerDown(e, index, id)}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                draggable={!showRemove[id] && !isMobile}
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                aria-current={activeItem === id ? 'page' : undefined}
                title={label}
              >
                <Icon size={20} weight="regular" className="lg-sidebar__nav-icon" />
                <span className="lg-sidebar__nav-tooltip">{label}</span>
                {showRemove[id] && (
                  <span
                    className="lg-sidebar__nav-remove"
                    onClick={(e) => handleRemoveIcon(e, id)}
                    title="Remove from menu"
                  >
                    <X size={10} weight="bold" />
                  </span>
                )}
              </button>
            );
          })}
          {/* Drag handle indicator */}
          <div className="lg-sidebar__nav-drag-hint">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="9" cy="5" r="1.5" fill="currentColor" />
              <circle cx="15" cy="5" r="1.5" fill="currentColor" />
              <circle cx="9" cy="12" r="1.5" fill="currentColor" />
              <circle cx="15" cy="12" r="1.5" fill="currentColor" />
              <circle cx="9" cy="19" r="1.5" fill="currentColor" />
              <circle cx="15" cy="19" r="1.5" fill="currentColor" />
            </svg>
          </div>
          {/* Mobile-only: theme toggle + close affordance for the bottom nav */}
          {isMobile && mobileExpanded && (
            <>
              <button
                className="lg-sidebar__nav-theme"
                onClick={handleThemeToggle}
                aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                title="Toggle theme"
              >
                {dark ? <Sun size={20} weight="regular" /> : <Moon size={20} weight="regular" />}
              </button>
              <button
                className="lg-sidebar__close"
                onClick={closeMobile}
                aria-label="Close menu"
                title="Close"
              >
                <X size={20} weight="regular" />
              </button>
            </>
          )}
        </nav>

        {/* ── Flyout panel ── */}
        {activeFlyout && SECTION_FLYOUTS[activeFlyout] && (() => {
          const flyout = SECTION_FLYOUTS[activeFlyout];
          const FlyoutIcon = flyout.icon;
          return (
            <div className="lg-sidebar__flyout">
              <div className="lg-sidebar__flyout-header">
                <span className="lg-sidebar__flyout-title">
                  <FlyoutIcon size={16} weight="regular" />
                  {flyout.title}
                </span>
                <button className="lg-sidebar__flyout-close" onClick={closeFlyout} aria-label="Close panel">
                  <X size={14} weight="regular" />
                </button>
              </div>
              {flyout.sections.map((section, si) => (
                <div key={si} className="lg-sidebar__flyout-section">
                  {section.title && <div className="lg-sidebar__flyout-section-title">{section.title}</div>}
                  {section.items.map(({ id, label, Icon: ItemIcon }) => (
                    <button key={id} className="lg-sidebar__flyout-item" onClick={() => handleFlyoutClick(id)}>
                      <ItemIcon size={14} weight="regular" className="lg-sidebar__flyout-item-icon" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          );
        })()}

        {/* ── Spacer ── */}
        <div className="lg-sidebar__spacer" />

        {/* ── Footer ── */}
        <div className="lg-sidebar__footer">
          <button className="lg-sidebar__theme-btn" onClick={handleThemeToggle}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            {dark ? <Sun size={18} weight="regular" /> : <Moon size={18} weight="regular" />}
          </button>
          <button className="lg-sidebar__settings-btn" onClick={() => setShowSettings(true)}
            aria-label="Open settings" title="Settings">
            <GearSix size={18} weight="regular" />
          </button>
        </div>
      </aside>

      {/* ── Panels ── */}
      <SettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)}
        onMenuIconsChange={(order) => setMenuIcons(order)} />
      <BookmarksPanel isOpen={showBookmarks} onClose={() => setShowBookmarks(false)} />
    </>
  );
}