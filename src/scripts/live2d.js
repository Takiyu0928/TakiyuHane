import live2dSettings from "../../shirones/settings/live2d.json";
import { languagePath, readLanguage } from "./site-language";

const isAdminRoute = () => /^(?:\/zh-cn)?\/admin(?:\/|$)/.test(window.location.pathname);

if (!isAdminRoute() && live2dSettings.enable !== false) {
  const desktop = window.matchMedia("(min-width: 769px)");
  const origin = window.location.origin;
  const models = Array.isArray(live2dSettings.models) && live2dSettings.models.length > 0
    ? live2dSettings.models
    : ["/pio/models/NOIR/noir-v3.model3.json"];
  const position = live2dSettings.position === "right" ? "bottom-right" : "bottom-left";
  const width = Number(live2dSettings.width) || 280;
  const hiddenOnMobile = live2dSettings.hiddenOnMobile !== false;
  const tips = {
    welcomeMessage: live2dSettings.dialog?.welcome ? [live2dSettings.dialog.welcome] : [],
    messages: Array.isArray(live2dSettings.dialog?.touch) ? live2dSettings.dialog.touch : [],
  };

  const widgetConfig = {
    model: models.length === 1
      ? { path: models[0], tips }
      : models.map((path, index) => (index === 0 ? { path, tips } : { path })),
    position,
    size: width,
    transitionDuration: 1500,
    transitionType: "slide",
    _hideAbout: Boolean(live2dSettings.hideAboutMenu),
  };

  let frame;
  function updateVisibility() {
    if (isAdminRoute() || (hiddenOnMobile && !desktop.matches)) {
      if (frame) frame.hidden = true;
      return;
    }
    if (frame) {
      frame.hidden = false;
      return;
    }
    frame = document.createElement("iframe");
    frame.id = "takiyuhane-live2d";
    frame.title = "NOIR Live2D";
    const dockSide = position === "bottom-right" ? "right:0;" : "left:0;";
    frame.style.cssText = `position:fixed;z-index:999;${dockSide}bottom:0;border:0;width:${width}px;height:600px;max-height:100dvh;opacity:0;pointer-events:none`;
    frame.addEventListener("load", () => {
      frame.contentWindow?.postMessage({ type: "l2d-init", config: widgetConfig }, origin);
    });
    frame.src = `/pio/live2d-host.html?lang=${readLanguage() === "zh_CN" ? "zh-CN" : "en"}`;
    document.body.append(frame);
  }

  window.addEventListener("message", (event) => {
    if (!frame || event.origin !== origin || event.source !== frame.contentWindow || !event.data) return;
    if (event.data.type === "l2d-loaded") {
      const height = Number(event.data.contentHeight);
      if (Number.isFinite(height) && height > 0) frame.style.height = `${Math.min(height, 800)}px`;
      frame.style.opacity = "1";
      frame.style.pointerEvents = "auto";
    } else if (event.data.type === "l2d-action") {
      if (event.data.action === "home") window.location.assign(languagePath("/", readLanguage()));
      if (event.data.action === "scrollToTop") {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }
  });

  desktop.addEventListener("change", updateVisibility);
  updateVisibility();
}
