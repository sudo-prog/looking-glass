import React, { useEffect, useState } from 'react';
import * as PluginRegistry from './PluginRegistry.js';
import './PluginHost.css';

export default function PluginHost({ pluginId }) {
  const [pluginInstance, setPluginInstance] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!pluginId) {
      setError('Plugin ID is required');
      return;
    }

    const plugin = PluginRegistry.get(pluginId);
    if (!plugin) {
      setError(`Plugin with ID '${pluginId}' not found`);
      return;
    }

    if (!plugin.enabled) {
      setError(`Plugin with ID '${pluginId}' is disabled`);
      return;
    }

    if (plugin.instance) {
      setPluginInstance(plugin.instance);
      return;
    }

    // Try to instantiate the plugin if not already done
    try {
      // Note: In a real implementation, the registry would have already instantiated
      // the plugin when enabled. We're doing it here as a fallback.
      const api = createPluginAPI(pluginId);
      const instance = plugin.entryPoint(api);
      setPluginInstance(instance);
    } catch (err) {
      setError(`Failed to instantiate plugin '${pluginId}': ${err.message}`);
    }
  }, [pluginId]);

  // Helper to create a sandboxed API for the plugin
  function createPluginAPI(pluginId) {
    return {
      // Canvas access (read-only by default, write if permitted)
      getCanvas: () => {
        PluginRegistry.assertPermission(pluginId, 'canvas-read');
        // In reality, we'd return actual canvas data from the store
        return { /* canvas data */ };
      },
      updateCanvas: (data) => {
        PluginRegistry.assertPermission(pluginId, 'canvas-write');
        // In reality, we'd update the canvas via the store
        return Promise.resolve();
      },
      
      // Storage access
      getItem: (key) => {
        PluginRegistry.assertPermission(pluginId, 'storage');
        return localStorage.getItem(`lg-plugin-${pluginId}-${key}`);
      },
      setItem: (key, value) => {
        PluginRegistry.assertPermission(pluginId, 'storage');
        localStorage.setItem(`lg-plugin-${pluginId}-${key}`, value);
      },
      removeItem: (key) => {
        PluginRegistry.assertPermission(pluginId, 'storage');
        localStorage.removeItem(`lg-plugin-${pluginId}-${key}`);
      },
      
      // Network access
      fetch: (url, options) => {
        PluginRegistry.assertPermission(pluginId, 'network');
        return fetch(url, options);
      },
      
      // Event hooks (these are called by the host at appropriate times)
      onMount: () => {}, // Host should call this when mounting
      onUnmount: () => {}, // Host should call this when unmounting
      onCanvasChange: () => {}, // Host should call this when canvas changes
    };
  }

  if (error) {
    return (
      <div className="plugin-host-error">
        Error: {error}
      </div>
    );
  }

  if (!pluginInstance) {
    return (
      <div className="plugin-host-loading">
        Loading plugin...
      </div>
    );
  }

  // Render the plugin's UI if it provides a render method
  if (typeof pluginInstance.render === 'function') {
    return (
      <div className="plugin-host">
        {pluginInstance.render()}
      </div>
    );
  }

  // If the plugin doesn't have a render method, we assume it manages its own UI
  // and we just provide a container.
  return (
    <div className="plugin-host">
      {/* Plugin UI will be rendered here by the plugin instance */ }
    </div>
  );
}