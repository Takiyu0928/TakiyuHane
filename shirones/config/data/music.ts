import type { TrackDescriptor } from "@/types/musicConfig";

const songs = "/assets/music/song";
const covers = "/assets/music/cover";
const artist = "ヨルシカ";

export const musicTracks: readonly TrackDescriptor[] = [
	{ id: "harudorobou", title: "春泥棒", artist, source: `${songs}/02. 春泥棒.ogg`, cover: `${covers}/創作.jpg`, duration: 290 },
	{ id: "ame-to-cappuccino", title: "雨とカプチーノ", artist, source: `${songs}/04 - 雨とカプチーノ.ogg`, cover: `${covers}/ヨルシカ.-.エルマ.jpg`, duration: 272 },
	{ id: "usotsuki", title: "嘘月", artist, source: `${songs}/05. 嘘月.ogg`, cover: `${covers}/創作.jpg`, duration: 290 },
	{ id: "kutsu-no-hanabi", title: "靴の花火", artist, source: `${songs}/06 - 靴の花火.ogg`, cover: `${covers}/靴の花火.jpg`, duration: 305 },
	{ id: "roujin-to-umi", title: "老人と海", artist, source: `${songs}/07 - 老人と海.ogg`, cover: `${covers}/幻燈.jpg`, duration: 257 },
	{ id: "hana-mojibake", title: "花人局", artist, source: `${songs}/07 - 花人局.ogg`, cover: `${covers}/盗作.jpg`, duration: 336 },
];
