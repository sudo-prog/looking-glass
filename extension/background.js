// Looking Glass Web Clipper - Background Service Worker
// Handles capture flow, offline queue, and syncing with the web app.

// We'll use a simple in-memory queue for offline captures.
// In a real extension, we might use IndexedDB or chrome.storage.local for persistence.
let captureQueue = [];

// Listen for messages from popup or content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'capturePage') {
    capturePage(message.tabId)
      .then(result => {
        sendResponse({ success: true, data: result });
      })
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    // Return true to indicate we will respond asynchronously
    return true;
  }
  if (message.action === 'getQueue') {
    sendResponse({ queue: captureQueue });
    return true;
  }
  if (message.action === 'clearQueue') {
    captureQueue = [];
    sendResponse({ success: true });
    return true;
  }
});

// Function to capture the current page
async function capturePage(tabId) {
  // We'll use the scripting API to execute content.js in the tab and get the data
  // Note: We already have a content script that runs at document_idle, but we can also execute it on demand.
  try {
    // Execute the content script in the tab to get the page data
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });

    // The content script should return an object with the page data
    // We assume the content script returns a promise or a value that we can use.
    // However, note that the content script we are going to write will be run at document_idle and will be listening for messages.
    // Alternatively, we can have the content script expose a function that we can call.

    // Let's change approach: We'll have the content script listen for a message from the background.
    // We'll send a message to the content script to request the page data.

    // Since we already have a content script running, we can send a message to it.
    // We'll use chrome.tabs.sendMessage to the content script.

    // We'll return a promise that resolves when we get the response from the content script.
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tabId, { action: 'getPageData' }, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!response || !response.success) {
          reject(new Error('Failed to get page data from content script'));
          return;
        }
        resolve(response.data);
      });
    });
  } catch (error) {
    throw new Error(`Failed to execute content script: ${error.message}`);
  }
}

// Listen for messages from content script (if we want to send data from content to background)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'pageData') {
    // We don't expect this in the background from the content script in our current design.
    // But we can handle it if needed.
    return false;
  }
  return false;
});

// Context menu item to capture the current page
chrome.contextMenus.create({
  id: 'capture-page',
  title: 'Capture page for Looking Glass',
  contexts: ['page']
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'capture-page' && tab.id) {
    capturePage(tab.id)
      .then(data => {
        // Save the captured data to local storage (or sync to the app)
        // For now, we'll just save it to the capture queue and try to sync.
        captureQueue.push({ 
          timestamp: Date.now(),
          data: data,
          url: tab.url,
          title: tab.title
        });
        // Try to sync with the app (if the app is open, we can try to send a message via websocket or local storage)
        // We'll use a simple approach: save to chrome.storage.local and hope the app listens for changes.
        chrome.storage.local.set({ 'lg-capture-queue': captureQueue }, () => {
          if (chrome.runtime.lastError) {
            console.error('Failed to save capture queue:', chrome.runtime.lastError);
          }
        });
      })
      .catch(error => {
        console.error('Failed to capture page:', error);
      });
  }
});

// Listen for changes in storage to sync with the app (if the app is listening)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes['lg-capture-queue']) {
    // The capture queue has been updated (maybe by the background or by another context)
    // We could trigger a sync here, but for now we just note that the queue changed.
    console.log('Capture queue updated in storage');
  }
});