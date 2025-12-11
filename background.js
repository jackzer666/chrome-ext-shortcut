const clearCookies = async () => {
  try {
    const cookies = await chrome.cookies.getAll({});
    let removed = 0;
    for (const cookie of cookies) {
      const protocol = cookie.secure ? "https://" : "http://";
      const domain = cookie.domain.startsWith(".") ? cookie.domain.slice(1) : cookie.domain;
      const url = `${protocol}${domain}${cookie.path || "/"}`;
      const result = await chrome.cookies.remove({
        url,
        name: cookie.name,
        storeId: cookie.storeId
      });
      if (result) removed += 1;
    }
    return {
      success: true,
      cleared: removed,
      message: removed ? `已清空 Cookies（${removed} 项）` : "Cookies 已为空"
    };
  } catch (error) {
    return { success: false, message: "清空 Cookies 失败", error };
  }
};

// 处理 content script 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "sc-clear-cookies") {
    clearCookies()
      .then(sendResponse)
      .catch((error) => {
        console.error("Storage Cleaner: 清空 Cookies 失败", error);
        sendResponse({ success: false, message: error?.message || "清理失败" });
      });
    return true; // 异步响应
  } else if (message?.type === "sc-set-network") {
    const tabId = sender?.tab?.id;
    if (!tabId) {
      sendResponse({ success: false, message: "缺少标签页上下文，无法切换网络" });
      return;
    }
    const offline = Boolean(message.offline);
    emulateNetwork(tabId, offline)
      .then(sendResponse)
      .catch((error) => {
        console.error("Storage Cleaner: 切换网络失败", error);
        sendResponse({ success: false, message: error?.message || "切换失败" });
      });
    return true; // 异步响应
  }
  return false;
});

const sessions = new Map(); // tabId -> attached boolean

const ensureAttached = async (tabId) => {
  if (sessions.get(tabId)) return;
  await new Promise((resolve, reject) => {
    chrome.debugger.attach({ tabId }, "1.3", () => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      resolve();
    });
  });
  await new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, "Network.enable", {}, () => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      resolve();
    });
  });
  sessions.set(tabId, true);
};

const detachIfAttached = (tabId) => {
  if (!sessions.get(tabId)) return;
  chrome.debugger.detach({ tabId }, () => {});
  sessions.delete(tabId);
};

const emulateNetwork = async (tabId, offline) => {
  await ensureAttached(tabId);
  await new Promise((resolve, reject) => {
    chrome.debugger.sendCommand(
      { tabId },
      "Network.emulateNetworkConditions",
      {
        offline,
        latency: offline ? 0 : 0,
        downloadThroughput: offline ? 0 : -1,
        uploadThroughput: offline ? 0 : -1
      },
      () => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
        resolve();
      }
    );
  });
  if (!offline) detachIfAttached(tabId);
  return {
    success: true,
    message: offline ? "已切换为离线（offline）" : "已切换为在线（online）"
  };
};

chrome.tabs.onRemoved.addListener((tabId) => detachIfAttached(tabId));

// 监听快捷键命令：一键清理当前活动标签页
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "clear-all-storage") return;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    await Promise.all([
      clearCookies(),
      chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => localStorage.clear() }),
      chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => sessionStorage.clear() })
    ]);
    console.info("Storage Cleaner: 快捷键清理完成");
  } catch (err) {
    console.error("Storage Cleaner: 快捷键清理失败", err);
  }
});

