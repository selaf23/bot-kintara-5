function isValid() {
  try { return !!chrome.runtime && !!chrome.runtime.id; } catch (e) { return false; }
}

function safeStorageSet(key, val) {
  if (!isValid()) return;
  try { chrome.storage.local.set({ [key]: val }); } catch (e) {}
}

function safeStorageGet(key, cb) {
  if (!isValid()) { setTimeout(function () { safeStorageGet(key, cb); }, 1000); return; }
  try { chrome.storage.local.get(key, cb); } catch (e) {}
}

function postCmd(data) {
  try { console.log('[KintaraAuto] Sending:', data.action, data); window.postMessage({ type: 'kintara-cmd', data: data }, '*'); } catch (e) {}
}

chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
  if (msg.type === 'exec') {
    postCmd(msg.data);
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === 'get-status') {
    sendResponse(ST);
    return true;
  }
});

window.addEventListener('message', function (e) {
  if (!e || !e.data || e.data.type !== 'kintara-status') return;
  if (e.data.data && e.data.data.captchaNeedsInput) {
    safeStorageSet('captchaPending', { id: e.data.data.captchaId });
    return;
  }
  if (e.data.data && e.data.data.captchaSolved) {
    chrome.storage.local.remove('captchaPending');
    return;
  }
  ST = e.data.data;
  safeStorageSet('automationStatus', ST);
});

function pollStorage() {
  safeStorageGet('pendingCommand', function (r) {
    if (r && r.pendingCommand) {
      if (isValid()) chrome.storage.local.remove('pendingCommand');
      postCmd(r.pendingCommand);
    }
  });
  setTimeout(pollStorage, 300);
}

console.log('[KintaraAuto] Content loaded');
pollStorage();
