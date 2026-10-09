/**
 * LOOKING GLASS — Yjs Provider (Optional Adapter)
 * Wraps a Yjs document and provides real-time collaboration via websockets.
 * Degrades gracefully when Yjs is not available or no websocket endpoint is configured.
 */

let YjsCache = null;
/**
 * @returns {Promise<Object|null>} The Yjs module if available, otherwise null.
 */
async function getYjs() {
  if (YjsCache !== null) {
    return YjsCache;
  }
  try {
    const yjs = await import('yjs');
    YjsCache = yjs;
    return yjs;
  } catch (e) {
    YjsCache = null;
    return null;
  }
}

/**
 * Custom error for when Yjs is not available.
 */
class CollabUnavailableError extends Error {
  constructor() {
    super('Yjs is not available. Install it with: pnpm add yjs y-websocket');
    this.name = 'CollabUnavailableError';
  }
}

/**
 * Create a Yjs collaboration provider.
 * @param {Object} opts
 * @param {import('yjs').Doc} [opts.doc] - A Yjs document. If not provided, a new one is created.
 * @param {string} opts.room - The websocket room name.
 * @param {Object} opts.user - The user object (must have at least an id and name for awareness).
 * @param {Function} opts.onAwareness - Callback when awareness changes (receives the awareness state).
 * @returns {Promise<Object>} A provider object with methods to connect, disconnect, and destroy.
 * @throws {CollabUnavailableError} If Yjs is not installed.
 */
export async function createCollabProvider({ doc, room, user, onAwareness }) {
  const Yjs = await getYjs();
  if (!Yjs) {
    throw new CollabUnavailableError();
  }

  // Use the provided doc or create a new one
  const ydoc = doc || new Yjs.Doc();

  // We'll try to import the websocket provider, but if it's not available, we cannot connect.
  // However, we can still use the Yjs doc locally.
  let ywsProvider = null;
  try {
    const { WebsocketProvider } = await import('y-websocket');
    ywsProvider = new WebsocketProvider(room, ydoc, {
      // Optional: parameters like url, etc. can be added here.
      // We assume the user will set up the websocket server and provide the room name.
      // The WebsocketProvider will try to connect to a default url (can be overridden).
      // For simplicity, we rely on the user to set the environment or use defaults.
      // Note: In a real app, we would pass the websocket URL from config.
    });
  } catch (e) {
    // y-websocket not available, we cannot connect to a websocket room.
    // We'll still return a provider that works locally but cannot sync.
    console.warn('y-websocket is not installed. Real-time collaboration requires y-websocket. Install with: pnpm add yjs y-websocket');
  }

  // Set up awareness if user and onAwareness are provided
  if (user && onAwareness && ydoc.awareness) {
    // Set initial awareness state
    ydoc.awareness.setLocalStateField('user', user);
    // Subscribe to awareness changes
    const awarenessChange = () => {
      onAwareness(ydoc.awareness.getStates());
    };
    ydoc.awareness.on('change', awarenessChange);
    // We'll return a dispose function for this subscription later
  }

  // Return the provider object
  return {
    doc: ydoc,
    /**
     * Connect to the websocket room (if WebsocketProvider is available).
     * @returns {Promise<void>}
     */
    connect: async () => {
      if (ywsProvider) {
        // The WebsocketProvider connects automatically upon creation.
        // We can wait for the synced event if needed.
        return new Promise((resolve) => {
          if (ywsProvider.synced) {
            resolve();
          } else {
            const onSynced = () => {
              ywsProvider.off('synced', onSynced);
              resolve();
            };
            ywsProvider.on('synced', onSynced);
          }
        });
      }
      // If no websocket provider, we consider ourselves already "connected" (locally).
      return Promise.resolve();
    },
    /**
     * Disconnect from the websocket room.
     */
    disconnect: () => {
      if (ywsProvider) {
        ywsProvider.disconnect();
      }
    },
    /**
     * Destroy the provider and clean up.
     */
    destroy: () => {
      if (ywsProvider) {
        ywsProvider.destroy();
      }
      // Destroy the Yjs doc to free memory? Not usually needed, but we can if we own it.
      // Note: if the doc was passed in, we might not want to destroy it.
      // We'll only destroy if we created it.
      if (!doc) {
        // We created the doc, so we can destroy it.
        ydoc.destroy();
      }
    },
    // Optionally, we can expose the awareness setLocalStateField method for users to update their own awareness.
    setAwarenessState: (field, value) => {
      if (ydoc.awareness) {
        ydoc.awareness.setLocalStateField(field, value);
      }
    },
  };
}