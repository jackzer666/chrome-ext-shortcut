const SIDEBAR_ROOT_ID = "sc-sidebar-root";
let injected = false;

  const fetchText = async (path) => {
    const url = chrome.runtime.getURL(path);
    const res = await fetch(url);
    return res.text();
  };

const createShadowHost = () => {
  const host = document.createElement("div");
  host.id = SIDEBAR_ROOT_ID;
  host.style.all = "unset";
  host.style.position = "relative";
  host.style.zIndex = "2147483647";
  document.documentElement.appendChild(host);
  return host.attachShadow({ mode: "open" });
};

  const injectSidebar = async () => {
  if (injected || document.getElementById(SIDEBAR_ROOT_ID)) return;
  injected = true;

  const [{ bindSidebar }, { clearLocalStorage, clearSessionStorage, clearCookies }] = await Promise.all([
    import(chrome.runtime.getURL("content/sidebar.js")),
    import(chrome.runtime.getURL("utils/storage-cleaner.js"))
  ]);

  const shadow = createShadowHost();
  const [html, css] = await Promise.all([
    fetchText("content/sidebar.html"),
    fetchText("content/sidebar.css")
  ]);

  const style = document.createElement("style");
  style.textContent = css;
  shadow.innerHTML = html;
  shadow.prepend(style);

  const iconMap = {
    toggle: chrome.runtime.getURL("icons/icon-toggle.svg"),
    cookie: chrome.runtime.getURL("icons/icon-cookie.svg"),
    local: chrome.runtime.getURL("icons/icon-local.svg"),
    session: chrome.runtime.getURL("icons/icon-session.svg"),
    "clear-all": chrome.runtime.getURL("icons/icon-clear-all.svg"),
    online: chrome.runtime.getURL("icons/icon-online.svg"),
    offline: chrome.runtime.getURL("icons/icon-offline.svg")
  };

  const onAction = async (action, payload = {}) => {
    switch (action) {
      case "clear-cookies":
        return clearCookies();
      case "clear-local":
        return clearLocalStorage();
      case "clear-session":
        return clearSessionStorage();
      case "clear-all": {
        const [cookiesRes, localRes, sessionRes] = await Promise.allSettled([
          clearCookies(),
          clearLocalStorage(),
          clearSessionStorage()
        ]);
        const success =
          cookiesRes.status === "fulfilled" && cookiesRes.value?.success &&
          localRes.status === "fulfilled" && localRes.value?.success &&
          sessionRes.status === "fulfilled" && sessionRes.value?.success;
        const messages = [];
        if (cookiesRes.status === "fulfilled" && cookiesRes.value?.message) messages.push(cookiesRes.value.message);
        if (localRes.status === "fulfilled" && localRes.value?.message) messages.push(localRes.value.message);
        if (sessionRes.status === "fulfilled" && sessionRes.value?.message) messages.push(sessionRes.value.message);
        return {
          success,
          message: success
            ? (messages.join("；") || "全部清理完成")
            : "部分清理失败，请重试"
        };
      }
      case "toggle-network": {
        const nextOffline = payload?.netState !== "offline";
        const res = await chrome.runtime.sendMessage({ type: "sc-set-network", offline: nextOffline });
        return { ...res, nextState: nextOffline ? "offline" : "online" };
      }
      default:
        return { success: false, message: "未知操作" };
    }
  };

  bindSidebar(shadow, onAction, iconMap);
};

// 确保在 DOM 准备后注入，且避免重复注入
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", injectSidebar, { once: true });
} else {
  injectSidebar();
}

// 处理 SPA 导航或热重载（可选：观察 body 变化保证存在性）
const observer = new MutationObserver(() => {
  if (!document.getElementById(SIDEBAR_ROOT_ID)) {
    injected = false;
    injectSidebar();
  }
});
observer.observe(document.documentElement, { childList: true });

