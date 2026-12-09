import type { SkillItem } from "@/types/skillsConfig";

export const skillsData: SkillItem[] = [];

export function getSkillsList(): SkillItem[] {
	return skillsData;
}
