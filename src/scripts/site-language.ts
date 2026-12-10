export type UiLanguage = "en" | "zh_CN";
const chinesePath = /^\/zh-cn(?=\/|$)/;

export function readLanguage(): UiLanguage {
  return chinesePath.test(location.pathname) || document.documentElement.lang.toLowerCase().startsWith("zh")
    ? "zh_CN"
    : "en";
}

export function languagePath(path: string, target: UiLanguage): string {
  const relative = path.replace(chinesePath, "") || "/";
  return target === "zh_CN" ? `/zh-cn${relative}` : relative;
}
