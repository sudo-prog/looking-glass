/**
 * LOOKING GLASS — Plugin Registry
 * Manages registration, lifecycle, and permissions for plugins.
 * Plugins run in a client-side courtesy sandbox (not a security boundary).
 * For true security, plugins should run in an iframe or Web Worker.
 */

// In-memory storage for registered plugins
let plugins = new Map();
// Persisted enabled/disabled state in localStorage
const ENABLED_PLUGINS_KEY = 'looking-glass-enabled-plugins';

/**
 * Load enabled plugins from localStorage
 */
function loadEnabledPlugins() {
  if (typeof localStorage === 'undefined') {
    return new Set();
  }
  try {
    const enabled = JSON.parse(localStorage.getItem(ENABLED_PLUGINS_KEY) || '[]');
    return new Set(enabled);
  } catch (e) {
    console.warn('[LG PluginRegistry] Failed to load enabled plugins from localStorage:', e);
    return new Set();
  }
}

/**
 * Save enabled plugins to localStorage
 */
function saveEnabledPlugins(enabledSet) {
  if (typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(ENABLED_PLUGINS_KEY, JSON.stringify(Array.from(enabledSet)));
  } catch (e) {
    console.error('[LG PluginRegistry] Failed to save enabled plugins to localStorage:', e);
  }
}

const enabledPlugins = loadEnabledPlugins();

/**
 * Validate a plugin manifest
 * @param {Object} manifest - The plugin manifest to validate
 * @throws {Error} If manifest is invalid
 */
function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('Plugin manifest must be an object');
  }

  const requiredFields = ['id', 'name', 'version', 'entry'];
  for (const field of requiredFields) {
    if (!manifest.hasOwnProperty(field)) {
      throw new Error(`Plugin manifest missing required field: ${field}`);
    }
    if (typeof manifest[field] !== 'string') {
      throw new Error(`Plugin manifest field '${field}' must be a string`);
    }
    if (manifest[field].trim() === '') {
      throw new Error(`Plugin manifest field '${field}' cannot be empty`);
    }
  }

  // Validate id format (alphanumeric + hyphens/underscores)
  if (!/^[a-zA-Z0-9_-]+$/.test(manifest.id)) {
    throw new Error('Plugin id must contain only alphanumeric characters, hyphens, and underscores');
  }

  // Validate version format (semver-like)
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    throw new Error('Plugin version must be in semver format (e.g., 1.0.0)');
  }

  // Validate permissions array if present
  if (manifest.permissions !== undefined) {
    if (!Array.isArray(manifest.permissions)) {
      throw new Error('Plugin permissions must be an array');
    }
    for (const perm of manifest.permissions) {
      if (typeof perm !== 'string') {
        throw new Error('Each permission must be a string');
      }
      if (!['canvas-read', 'canvas-write', 'storage', 'network'].includes(perm)) {
        throw new Error(`Unknown permission: ${perm}. Valid permissions: canvas-read, canvas-write, storage, network`);
      }
    }
  }
}

/**
 * Register a plugin
 * @param {Object} manifest - The plugin manifest
 * @param {Function} entryPoint - The plugin's entry point function
 */
export function register(manifest, entryPoint) {
  // Validate manifest
  validateManifest(manifest);

  // Check for duplicate ID
  if (plugins.has(manifest.id)) {
    throw new Error(`Plugin with id '${manifest.id}' is already registered`);
  }

  // Create plugin instance
  const plugin = {
    manifest,
    entryPoint,
    enabled: enabledPlugins.has(manifest.id),
    instance: null,
  };

  plugins.set(manifest.id, plugin);

  // Auto-enable if it was previously enabled
  if (plugin.enabled) {
    enable(manifest.id);
  }

  return plugin;
}

/**
 * Unregister a plugin
 * @param {string} id - The plugin id to unregister
 */
export function unregister(id) {
  if (!plugins.has(id)) {
    throw new Error(`Plugin with id '${id}' not found`);
  }

  // Disable first if enabled
  if (plugins.get(id).enabled) {
    disable(id);
  }

  plugins.delete(id);
  // Also remove from enabled plugins list
  enabledPlugins.delete(id);
  saveEnabledPlugins(enabledPlugins);
}

/**
 * List all registered plugins
 * @returns {Array} Array of plugin manifests
 */
export function list() {
  return Array.from(plugins.values()).map(p => p.manifest);
}

/**
 * Get a plugin by id
 * @param {string} id - The plugin id
 * @returns {Object|null} The plugin or null if not found
 */
export function get(id) {
  return plugins.get(id) || null;
}

/**
 * Check if a plugin has a specific permission
 * @param {string} id - The plugin id
 * @param {string} permission - The permission to check
 * @returns {boolean} True if plugin has permission
 */
export function hasPermission(id, permission) {
  const plugin = get(id);
  if (!plugin) return false;
  return plugin.manifest.permissions && plugin.manifest.permissions.includes(permission);
}

/**
 * Assert that a plugin has a specific permission, throwing if not
 * @param {string} id - The plugin id
 * @param {string} permission - The permission to assert
 * @throws {Error} If plugin doesn't have permission
 */
export function assertPermission(id, permission) {
  if (!hasPermission(id, permission)) {
    const plugin = get(id);
    const pluginName = plugin ? plugin.manifest.name : id;
    throw new Error(`Plugin '${pluginName}' missing required permission: ${permission}`);
  }
}

/**
 * Enable a plugin
 * @param {string} id - The plugin id to enable
 */
export function enable(id) {
  const plugin = get(id);
  if (!plugin) {
    throw new Error(`Plugin with id '${id}' not found`);
  }

  if (plugin.enabled) return; // Already enabled

  plugin.enabled = true;
  enabledPlugins.add(id);
  saveEnabledPlugins(enabledPlugins);

  // Instantiate the plugin if we have an entry point
  if (plugin.entryPoint && !plugin.instance) {
    try {
      // Create a sandboxed API instance for this plugin
      const api = createPluginAPI(id);
      plugin.instance = plugin.entryPoint(api);
    } catch (e) {
      console.error(`[LG PluginRegistry] Failed to instantiate plugin '${id}':`, e);
      plugin.instance = null;
    }
  }
}

/**
 * Disable a plugin
 * @param {string} id - The plugin id to disable
 */
export function disable(id) {
  const plugin = get(id);
  if (!plugin) {
    throw new Error(`Plugin with id '${id}' not found`);
  }

  if (!plugin.enabled) return; // Already disabled

  plugin.enabled = false;
  enabledPlugins.delete(id);
  saveEnabledPlugins(enabledPlugins);

  // Clean up instance if needed
  if (plugin.instance && typeof plugin.instance.onUnmount === 'function') {
    try {
      plugin.instance.onUnmount();
    } catch (e) {
      console.error(`[LG PluginRegistry] Error during plugin '${id}' unmount:`, e);
    }
  }
  plugin.instance = null;
}

/**
 * Create a sandboxed API for a plugin
 * @param {string} pluginId - The id of the plugin requesting the API
 * @returns {Object} The plugin API facade
 */
function createPluginAPI(pluginId) {
  // We'll return a facade that only exposes permitted functionality
  // In a real implementation, this would be more sophisticated
  // For now, we return a basic API that throws on unauthorized access
  
  return {
    // Canvas access (read-only by default, write if permitted)
    getCanvas: () => {
      assertPermission(pluginId, 'canvas-read');
      // In reality, we'd return actual canvas data
      return { /* canvas data */ };
    },
    updateCanvas: (data) => {
      assertPermission(pluginId, 'canvas-write');
      // In reality, we'd update the canvas
      return Promise.resolve();
    },
    
    // Storage access
    getItem: (key) => {
      assertPermission(pluginId, 'storage');
      return localStorage.getItem(`lg-plugin-${pluginId}-${key}`);
    },
    setItem: (key, value) => {
      assertPermission(pluginId, 'storage');
      localStorage.setItem(`lg-plugin-${pluginId}-${key}`, value);
    },
    removeItem: (key) => {
      assertPermission(pluginId, 'storage');
      localStorage.removeItem(`lg-plugin-${pluginId}-${key}`);
    },
    
    // Network access
    fetch: (url, options) => {
      assertPermission(pluginId, 'network');
      return fetch(url, options);
    },
    
    // Event hooks (these would be called by the host)
    onMount: () => {}, // Placeholder - host should call this
    onUnmount: () => {}, // Placeholder - host should call this
    onCanvasChange: () => {}, // Placeholder - host should call this
  };
}

/**
 * Get all enabled plugins
 * @returns {Array} Array of enabled plugin instances
 */
export function getEnabledPlugins() {
  return Array.from(plugins.values())
    .filter(p => p.enabled && p.instance !== null)
    .map(p => p.instance);
}