import { mount, unmount } from "svelte";
import { fabConfig } from "../../shirones/config/fabConfig";
import SiteLanguageButton from "../components/site/SiteLanguageButton.svelte";
import { languagePath, readLanguage } from "./site-language";
let languageWidget: { target: HTMLElement; component: ReturnType<typeof mount> } | undefined;
let scheduled = false;

const fabOrder = new Map<string, number>();
if (Array.isArray(fabConfig.items)) {
  for (const item of fabConfig.items) {
    if (item?.enable && typeof item.type === "string" && !fabOrder.has(item.type)) {
      fabOrder.set(item.type, fabOrder.size);
    }
  }
  for (const item of fabConfig.items) {
    if (item && typeof item.type === "string" && !fabOrder.has(item.type)) {
      fabOrder.set(item.type, fabOrder.size);
    }
  }
}

function getFabSlotType(slot: HTMLElement): string | null {
  return slot.getAttribute("data-fab-type")
    ?? slot.querySelector<HTMLElement>("[data-fab-type]")?.getAttribute("data-fab-type")
    ?? null;
}

function syncFabOrder() {
  if (!fabConfig.enable || fabOrder.size === 0) return;
  const controls = document.getElementById("floating-controls");
  if (!controls) return;
  const slots = Array.from(controls.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.hasAttribute("data-fab-slot"),
  );
  if (slots.length < 2) return;

  const ordered = slots
    .map((slot, index) => {
      const type = getFabSlotType(slot);
      const rank = type !== null ? (fabOrder.get(type) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
      return { slot, rank, index };
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ slot }) => slot);

  if (ordered.every((slot, index) => slot === slots[index])) return;

  for (let i = ordered.length - 2; i >= 0; i -= 1) {
    if (ordered[i].nextElementSibling !== ordered[i + 1]) {
      controls.insertBefore(ordered[i], ordered[i + 1]);
    }
  }
}

function clearLanguageWidget() {
  if (languageWidget) { void unmount(languageWidget.component); languageWidget.target.remove(); }
  languageWidget = undefined;
}

function toggleLanguage() {
  const target = readLanguage() === "en" ? "zh_CN" : "en";
  location.assign(languagePath(location.pathname, target) + location.search + location.hash);
}

const observer = new MutationObserver((records) => {
  if (!languageWidget?.target.isConnected ||
    records.some(({ addedNodes }) => Array.from(addedNodes).some((node) =>
      node instanceof Element && (
        node.id === "navbar" ||
        node.id === "floating-controls" ||
        Boolean(node.querySelector("#navbar, #floating-controls"))
      )))) schedule();
});

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; syncUi(); });
}

function setBrandIcon() {
  const mark = document.querySelector("#navbar > div > a.group > span:first-child");
  if (!mark) return;
  const icon = document.createElement("img");
  icon.src = `${import.meta.env.BASE_URL.replace(/\/?$/, "/")}assets/home/wiki-icon.webp`;
  icon.alt = "";
  icon.width = 22;
  icon.height = 22;
  icon.style.objectFit = "contain";
  icon.style.flexShrink = "0";
  mark.replaceWith(icon);
}

function localizeFixedThemeLabels() {
  if (readLanguage() !== "zh_CN") return;
  // Only these upstream accessibility labels are hard-coded, not i18n keys.
  for (const avatar of document.querySelectorAll('#sidebar img[alt="Profile Image of the Author"]')) {
    avatar.setAttribute("alt", "作者头像");
  }
  for (const link of document.querySelectorAll(
    '#swup-container a[aria-label^="View all posts in the "], #swup-container a[aria-label^="View all posts with the "]',
  )) {
    const value = link.getAttribute("aria-label") ?? "";
    const category = /^View all posts in the (.+) category$/.exec(value);
    const tag = /^View all posts with the (.+) tag$/.exec(value);
    if (category) link.setAttribute("aria-label", `查看「${category[1]}」分类的全部文章`);
    else if (tag) link.setAttribute("aria-label", `查看带有「${tag[1]}」标签的全部文章`);
  }
}

function syncUi() {
  observer.disconnect();
  if (!document.body) {
    document.addEventListener("DOMContentLoaded", schedule, { once: true });
    return;
  }
  if (/^(?:\/zh-cn)?\/admin(?:\/|$)/.test(location.pathname)) {
    clearLanguageWidget();
    return;
  }
  setBrandIcon();
  localizeFixedThemeLabels();
  syncFabOrder();
  const spacer = document.querySelector("#navbar > div > .flex-1");
  if (spacer && !languageWidget?.target.isConnected) {
    if (languageWidget) void unmount(languageWidget.component);
    const target = document.createElement("span");
    target.className = "inline-flex shrink-0";
    spacer.after(target);
    languageWidget = { target, component: mount(SiteLanguageButton, { target, props: { language: readLanguage(), onChange: toggleLanguage } }) };
  }
  observer.observe(document.body, { childList: true, subtree: true });
}

document.addEventListener("swup:content:replace", schedule);
document.addEventListener("swup:page:view", schedule);
document.addEventListener("astro:page-load", schedule);
syncUi();
