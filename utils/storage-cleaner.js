/**
 * 清理当前页面上下文的存储工具。
 * 注意：content script 运行在隔离环境，但 local/sessionStorage
 * 作用于页面所在的 document 源。
 */
export const clearLocalStorage = async () => {
  try {
    const before = localStorage.length;
    localStorage.clear();
    return {
      success: true,
      cleared: before,
      message: before ? `已清空 LocalStorage（${before} 项）` : "LocalStorage 已为空"
    };
  } catch (error) {
    return { success: false, error, message: "清空 LocalStorage 失败" };
  }
};

export const clearSessionStorage = async () => {
  try {
    const before = sessionStorage.length;
    sessionStorage.clear();
    return {
      success: true,
      cleared: before,
      message: before ? `已清空 SessionStorage（${before} 项）` : "SessionStorage 已为空"
    };
  } catch (error) {
    return { success: false, error, message: "清空 SessionStorage 失败" };
  }
};

/**
 * 通过 background 请求清理 Cookies。
 */
export const clearCookies = async () => {
  const res = await chrome.runtime.sendMessage({ type: "sc-clear-cookies" });
  return res ?? { success: false, message: "清空 Cookies 失败" };
};

