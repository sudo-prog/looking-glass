# Looking Glass Plugin API

This document defines the contract between the Looking Glass application and its plugins.

## Manifest Schema

A plugin must declare a manifest with the following fields:

```json
{
  "id": "string",           // Unique identifier (alphanumeric, hyphens, underscores)
  "name": "string",         // Human-readable name
  "version": "string",      // Semver version (e.g., "1.0.0")
  "entry": "string",        // Entry point function name (to be resolved by the host)
  "permissions": [          // Optional array of permissions
    "canvas-read",          // Read access to canvas data
    "canvas-write",         // Write access to canvas data
    "storage",              // Access to plugin-specific localStorage
    "network"               // Ability to make network requests
  ]
}
```

## Granted API Surface

When a plugin is enabled, the host provides it with an API object through its entry point.
This API object has the following methods:

### Canvas Access

```javascript
// Get canvas data (requires canvas-read permission)
getCanvas(): Promise<CanvasData>

// Update canvas data (requires canvas-write permission)
updateCanvas(data: Partial<CanvasData>): Promise<void>
```

Where `CanvasData` is a serializable object representing the current state of the canvas.

### Storage Access

```javascript
// Get an item from plugin-specific storage
getItem(key: string): string | null

// Set an item in plugin-specific storage
setItem(key: string, value: string): void

// Remove an item from plugin-specific storage
removeItem(key: string): void
```

Plugin-specific storage is isolated using the prefix `lg-plugin-{pluginId}-`.

### Network Access

```javascript
// Make a network request (requires network permission)
fetch(url: string, options?: RequestInit): Promise<Response>
```

### Lifecycle Hooks (to be implemented by the plugin)

The host will call these methods on the plugin instance at appropriate times:

```javascript
// Called when the plugin is mounted and ready
onMount(): void

// Called when the plugin is about to be unmounted
onUnmount(): void

// Called when the canvas changes significantly
onCanvasChange(): void
```

## Worked Example

Here's a simple plugin that adds a timestamp to the canvas every 5 seconds:

### manifest.json
```json
{
  "id": "timestamp-plugin",
  "name": "Timestamp Plugin",
  "version": "1.0.0",
  "entry": "timestampPluginEntry",
  "permissions": ["canvas-write"]
}
```

### timestamp-plugin.js
```javascript
function timestampPluginEntry(api) {
  let intervalId = null;
  
  return {
    onMount() {
      // Add timestamp every 5 seconds
      intervalId = setInterval(async () => {
        const canvas = await api.getCanvas();
        // In a real plugin, we would modify the canvas data here
        console.log('Would add timestamp to canvas');
      }, 5000);
    },
    
    onUnmount() {
      if (intervalId) {
        clearInterval(intervalId);
      }
    }
  };
}

// Export the entry point so the host can find it
export { timestampPluginEntry };
```

## Permission Descriptions

- **canvas-read**: Allows the plugin to read the current state of the canvas
- **canvas-write**: Allows the plugin to modify the canvas state
- **storage**: Allows the plugin to persist data in its isolated storage area
- **network**: Allows the plugin to make HTTP requests to external services

## Security Notes

⚠️ **This is a client-side courtesy sandbox, not a security boundary.**
Plugins run in the same origin as the main application and cannot be fully isolated
without using iframes or Web Workers. A determined malicious plugin could:
- Access other plugins' storage by guessing keys
- Attempt to read sensitive data from the main application
- Make unauthorized network requests

For production use with untrusted plugins, consider:
1. Running plugins in iframes with sandboxed attributes
2. Using Web Workers to isolate plugin execution
3. Implementing a strict Content Security Policy (CSP)
4. Validating and sanitizing all plugin inputs

The current implementation relies on plugin developers following the permission system
and not attempting to bypass it. The host does not attempt to prevent plugins from
accessing `window`, `document`, `localStorage`, or `fetch` directly — it only provides
a convenient API and documents what is permitted.