<!-- Secondary utility in the existing top bar; use the theme's standard 40 px icon button, with no new accent or elevation. -->
<script lang="ts">
import IconButton from "@components/atoms/action/IconButton.svelte";
import type { UiLanguage } from "../../scripts/site-language";

let { language, onChange }: { language: UiLanguage; onChange: () => void } = $props();
const label = $derived(language === "en" ? "Switch to Chinese / 切换为中文" : "切换为英文 / Switch to English");
</script>

<span data-no-ui-translate class="inline-flex shrink-0">
  <IconButton id="site-language-switch" {label} title={label} onclick={onChange}>
    <span aria-hidden="true" class="text-sm font-bold">{language === "en" ? "ZH" : "EN"}</span>
  </IconButton>
</span>
