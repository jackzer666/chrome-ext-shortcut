/**
 * 负责侧边栏的交互绑定与状态反馈。
 * @param {ShadowRoot} shadowRoot 侧边栏 shadow root
 * @param {(action: string) => Promise<{success: boolean, message?: string}>} onAction 行为处理
 * @param {Record<string, string>} iconMap 图标名到 URL 的映射
 */
const SELECTORS = {
  sidebar: ".sc-sidebar",
  panel: ".sc-panel",
  toggle: ".sc-toggle",
  toast: ".sc-toast-bar",
  networkBtn: '[data-action="toggle-network"]',
  buttons: ".sc-icon-btn"
};

export const bindSidebar = (shadowRoot, onAction, iconMap) => {
  const sidebar = shadowRoot.querySelector(SELECTORS.sidebar);
  const panel = shadowRoot.querySelector(SELECTORS.panel);
  const toggle = shadowRoot.querySelector(SELECTORS.toggle);
  const toast = shadowRoot.querySelector(SELECTORS.toast);
  const networkBtn = shadowRoot.querySelector(SELECTORS.networkBtn);

  const popover = document.createElement("div");
  popover.className = "sc-popover";
  popover.hidden = true;
  sidebar.appendChild(popover);
  let popTimer = null;

  // 设置图标真实路径
  shadowRoot.querySelectorAll("img[data-icon]").forEach((img) => {
    const key = img.dataset.icon;
    if (key && iconMap[key]) {
      img.src = iconMap[key];
    }
  });

  const showPopover = (btn) => {
    if (!btn || !popover) return;
    const text = btn.dataset.tooltip;
    if (!text) return;
    const sidebarRect = sidebar.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const top = btnRect.top - sidebarRect.top + btnRect.height / 2;
    popover.textContent = text;
    popover.style.top = `${top}px`;
    popover.hidden = false;
    requestAnimationFrame(() => popover.classList.add("visible"));
  };

  const hidePopover = () => {
    popover.classList.remove("visible");
    popover.hidden = true;
  };

  const bindTooltip = (btn) => {
    btn.addEventListener("pointerenter", () => {
      clearTimeout(popTimer);
      popTimer = setTimeout(() => showPopover(btn), 500);
    });
    btn.addEventListener("pointerleave", () => {
      clearTimeout(popTimer);
      hidePopover();
    });
  };

  const setToast = (message, variant = "") => {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = !message;
    toast.classList.remove("sc-success", "sc-error");
    if (variant) toast.classList.add(variant);
    if (message) {
      clearTimeout(setToast.timer);
      setToast.timer = setTimeout(() => {
        toast.hidden = true;
      }, 2000);
    }
  };

  const setButtonState = (btn, state) => {
    btn.classList.remove("sc-loading", "sc-success", "sc-error");
    if (state) btn.classList.add(state);
  };

  const setNetworkButtonState = (state) => {
    if (!networkBtn) return;
    networkBtn.dataset.netState = state;
    networkBtn.title = state === "offline" ? "切换为在线" : "切换为离线";
    networkBtn.setAttribute("aria-label", networkBtn.title);
    networkBtn.dataset.tooltip = networkBtn.title;
    networkBtn.classList.toggle("sc-warning", state === "offline");
    const img = networkBtn.querySelector("img");
    if (img) {
      img.src = state === "offline" ? iconMap.offline : iconMap.online;
    }
  };

  setNetworkButtonState("online");

  const handleAction = async (btn, action) => {
    setButtonState(btn, "sc-loading");
    try {
      const payload = { netState: btn.dataset?.netState };
      const result = await onAction(action, payload);
      if (result?.success) {
        setButtonState(btn, "sc-success");
        setToast(result.message || "完成", "sc-success");
        if (action === "toggle-network" && result.nextState) {
          setNetworkButtonState(result.nextState);
        }
      } else {
        setButtonState(btn, "sc-error");
        setToast(result?.message || "操作失败", "sc-error");
      }
    } catch (error) {
      console.error("[Storage Cleaner] action error", error);
      setButtonState(btn, "sc-error");
      setToast(error?.message || "操作失败", "sc-error");
    } finally {
      setTimeout(() => setButtonState(btn, ""), 600);
    }
  };

  panel.addEventListener("click", (e) => {
    const btn = e.target.closest(".sc-icon-btn");
    if (!btn) return;
    const action = btn.dataset.action;
    if (!action) return;
    handleAction(btn, action);
  });

  [toggle, ...panel.querySelectorAll(SELECTORS.buttons)].forEach((btn) => bindTooltip(btn));

  toggle.addEventListener("click", () => {
    sidebar.classList.toggle("sc-collapsed");
  });

  // 仅在支持 hover 的环境下启用移入/移出展开收起，移动端用点击切换
  const supportsHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isTouch = matchMedia("(hover: none), (pointer: coarse)").matches;

  if (supportsHover) {
    sidebar.addEventListener("mouseenter", () => {
      sidebar.classList.remove("sc-collapsed");
    });
    sidebar.addEventListener("mouseleave", () => {
      sidebar.classList.add("sc-collapsed");
    });
  } else if (isTouch) {
    // 移动端：轻触即可展开，再点击 toggle 收起
    sidebar.addEventListener("pointerdown", () => {
      sidebar.classList.remove("sc-collapsed");
    });
  }
};

