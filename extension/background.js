chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
  if (msg.type === 'forward-to-automation') {
    chrome.storage.local.set({ pendingCommand: msg.data }, function () {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (msg.type === 'get-automation-state') {
    chrome.storage.local.get('automationStatus', function (r) {
      sendResponse(r ? r.automationStatus || null : null);
    });
    return true;
  }
});
