// Looking Glass Web Clipper - Content Script
// Runs on every page at document_idle to extract page metadata and handle capture requests.

// We'll listen for messages from the background script to capture the page.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getPageData') {
    // Extract page data
    const pageData = {
      url: window.location.href,
      title: document.title,
      favicon: getFavicon(),
      selection: window.getSelection().toString().substring(0, 500), // limit selection length
      // We could also take a screenshot using html2canvas, but that would require the library.
      // For now, we'll skip the screenshot and rely on the extension to capture the URL and title.
      // The web app can then fetch the URL and create a card from it.
    };
    sendResponse({ success: true, data: pageData });
    return true; // Indicates we will respond asynchronously (though we are responding synchronously here, but returning true is required for async response)
  }
  return false; // We don't handle other messages
});

// Helper to get the favicon URL
function getFavicon() {
  // Try to get the favicon from the document head
  const link = document.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
  if (link && link.href) {
    return link.href;
  }
  // Fallback to the default favicon location
  return `${window.location.origin}/favicon.ico`;
}