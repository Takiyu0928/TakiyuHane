import { mount, unmount } from "svelte";
import SiteLanguageButton from "../components/site/SiteLanguageButton.svelte";
import { languagePath, readLanguage } from "./site-language";
let languageWidget: { target: HTMLElement; component: ReturnType<typeof mount> } | undefined;
let scheduled = false;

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
      node instanceof Element && (node.id === "navbar" || node.querySelector("#navbar"))))) schedule();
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
