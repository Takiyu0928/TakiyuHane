// Shared by Vercel and the local in-memory preview. These models contain data only.
function check(condition, message) {
  if (!condition) throw Object.assign(new Error(message), { status: 400 });
}

function text(value) {
  return typeof value === "string" && value.trim() !== "";
}

function link(value, label) {
  const url = text(value) && URL.canParse(value) && new URL(value);
  check(url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password,
    `${label}需要不含凭据的 HTTP(S) 地址。`);
}

function switches(...values) {
  check(values.every((item) => typeof item === "boolean"), "开关值必须为布尔值。");
}

function comments(value) {
  const { enable, provider, lazy, twikoo, waline, giscus } = value;
  switches(enable, lazy);
  check(["none", "giscus", "twikoo", "waline"].includes(provider), "未知的评论服务。");
  check(!enable || provider !== "none", "请先选择评论服务。");
  if (!enable) return;
  if (provider === "twikoo") {
    check(text(twikoo.envId), "请填写 Twikoo 环境 ID 或服务地址。");
    if (twikoo.envId.includes(":")) link(twikoo.envId, "Twikoo");
  } else if (provider === "waline") {
    link(waline.serverURL, "Waline");
    check(Number.isInteger(waline.pageSize) && waline.pageSize >= 1 && waline.pageSize <= 100,
      "Waline 每页评论数需为 1 到 100 的整数。");
  } else {
    check(/^[\w.-]+\/[\w.-]+$/.test(giscus.repo) && text(giscus.repoId) && text(giscus.categoryId),
      "请填写 Giscus 仓库（owner/repo）、仓库 ID 和分类 ID。");
  }
}

function entries(rows, games) {
  check(Array.isArray(rows), "条目必须为列表。");
  const ids = new Set();
  for (const item of rows) {
    check(text(item.id) && text(item.name) && text(item.category), "请填写条目 ID、名称和分类。");
    check(!ids.has(item.id.trim()), `重复的条目 ID：${item.id}`);
    ids.add(item.id.trim());
    if (games) {
      check(["playing", "completed", "backlog", "wishlist"].includes(item.status), "请选择游戏状态。");
      check(text(item.developer) && text(item.description), `请填写「${item.name}」的开发商和简介。`);
      check(item.rating === undefined || (Number.isFinite(item.rating) && item.rating >= 0 && item.rating <= 5 && Number.isInteger(item.rating * 2)),
        "游戏评分需在 0 到 5 之间，以 0.5 为单位。");
      check(item.hours === undefined || (Number.isFinite(item.hours) && item.hours >= 0), "游戏时长不能为负。");
      if (item.link) link(item.link, "游戏链接");
    } else {
      check(["chat", "coding", "image", "audio", "video", "writing", "search", "other"].includes(item.category),
        "请选择探索分类。");
      check(["daily", "weekly", "occasional", "experimental"].includes(item.frequency), "请选择使用频率。");
      check(text(item.description?.en) && text(item.icon), `请填写「${item.name}」的英文简介和图标。`);
      if (item.color) check(/^#[\da-f]{6}$/i.test(item.color), "探索条目颜色需为六位十六进制色值。");
      if (item.url) {
        check(/^https?:\/\/\S+$/.test(item.url), "探索链接应以小写 http:// 或 https:// 开头。");
        link(item.url, "探索链接");
      }
    }
  }
}

const validators = new Map([
  ["profileConfig", ({ links }) => {
    check(Array.isArray(links), "社交链接必须为列表。");
    for (const item of links) {
      check(text(item.name) && text(item.url) && text(item.icon), "请检查社交链接名称、图标和地址。");
      if (!/^(?:mailto:|tel:|\/(?![\\/]))/i.test(item.url)) link(item.url, "社交链接");
    }
  }],
  ["articleConfig", ({ lastUpdated, discovery, share }) => {
    switches(lastUpdated.enable, discovery.enable, share.enable, share.includeCover);
    check(Number.isSafeInteger(lastUpdated.minimumAgeDays) && lastUpdated.minimumAgeDays >= 0,
      "更新提示天数需为非负整数。");
    for (const group of [discovery.related, discovery.random]) {
      switches(group.enable);
      check(Number.isInteger(group.count) && group.count >= 0 && group.count <= 6, "推荐数量需为 0 到 6 的整数。");
    }
  }],
  ["licenseConfig", ({ enable, name, url }) => {
    switches(enable);
    if (enable) check(text(name) && text(url), "请填写许可协议名称和链接。");
    if (url) link(url, "许可协议链接");
  }],
  ["commentConfig", comments],
  ["fabConfig", ({ enable, size, align, items }) => {
    switches(enable);
    check(["small", "regular"].includes(size) && ["start", "end"].includes(align),
      "请检查悬浮按钮的大小和对齐方式。");
    check(Array.isArray(items) && new Set(items.map((item) => item.type)).size === items.length,
      "悬浮按钮类型不能重复。");
    for (const item of items) {
      check(["top", "toc", "home", "comment"].includes(item.type), "未知悬浮按钮类型。");
      switches(item.enable);
    }
  }],
  ["gamesData", (rows) => entries(rows, true)],
  ["aiToolsData", (rows) => entries(rows, false)],
]);

export function validateManagedSettings(variable, value) {
  const validate = validators.get(variable);
  if (!validate) return false;
  JSON.stringify(value, (key, field) => {
    check(key !== "__raw" && key !== "__proto__", "设置仅支持普通数据。");
    return field;
  });
  validate(value);
  return true;
}
