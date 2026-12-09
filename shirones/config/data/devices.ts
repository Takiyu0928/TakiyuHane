import type { DeviceItem } from "@/types/devicesConfig";

export const devicesData: DeviceItem[] = [
	{
		id: "xiaomi-17-pro-max",
		name: "Xiaomi 17ProMax",
		brand: "Xiaomi",
		category: "mobile",
		status: "active",
		specs: "White / 16GB + 512GB",
		description: "",
		image: "/images/device/Xiaomi%2017ProMax.png",
		link: "https://www.mi.com/prod/xiaomi-17-pro-max",
	},
	{
		id: "rog-g615",
		name: "ROG G615",
		brand: "ASUS ROG",
		category: "desk",
		status: "active",
		specs: "U9-275hx 5070ti",
		description: "",
		image: "/images/device/ROG-StrixG16.png",
		link: "https://rog.asus.com.cn/laptops/rog-strix/rog-strix-g16-2025/",
	},
];

export function getDevicesList(): DeviceItem[] {
	return devicesData;
}
