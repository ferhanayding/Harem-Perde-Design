import type { Lang } from "@/i18n";

export type Photo = { src: string; width: number; height: number };

export type Project = {
  slug: string;
  name: string;
  location: Record<Lang, string>;
  /** YouTube video id */
  video?: string;
  /** Index of the photo shown large under the featured project. */
  highlight?: number;
  photos: Photo[];
};

const P = (slug: string, sizes: [number, number][]): Photo[] =>
  sizes.map(([width, height], i) => ({
    src: `/images/projects/${slug}/${String(i + 1).padStart(2, "0")}.webp`,
    width,
    height,
  }));

export const projects: Project[] = [
  {
    slug: "meysari",
    name: "Meysari Grand Hotel & Spa",
    location: { az: "Şamaxı", en: "Shamakhi", ru: "Шамахы", tr: "Şamahı" },
    video: "uHq-dzFwOdg",
    highlight: 1,
    photos: P("meysari", [
      [2000, 1500], [1206, 646], [1500, 2000], [1500, 2000],
      [1500, 2000], [2000, 1500], [2000, 1500], [1500, 2000],
    ]),
  },
  {
    slug: "chenot",
    name: "Chenot Palace",
    location: { az: "Qəbələ", en: "Gabala", ru: "Габала", tr: "Gebele" },
    photos: P("chenot", [
      [1600, 1200], [1600, 1200], [2000, 1236], [1200, 1600], [1200, 1600], [1360, 917],
    ]),
  },
  {
    slug: "mariana",
    name: "Mariana Trench Hotel & Spa",
    location: { az: "Sumqayıt", en: "Sumgait", ru: "Сумгаит", tr: "Sumgayıt" },
    photos: P("mariana", [
      [725, 900], [1090, 900], [1500, 2000], [960, 576], [960, 576], [960, 576], [960, 576],
      [960, 576], [960, 576], [960, 576], [960, 576], [960, 576], [1280, 853],
    ]),
  },
  {
    slug: "agali",
    name: "Ağalı Hotel",
    location: { az: "Zəngilan", en: "Zangilan", ru: "Зангилан", tr: "Zengilan" },
    photos: P("agali", [
      [2000, 1500], [2000, 1500], [2000, 1500], [2000, 1500], [2000, 1500],
      [1500, 2000], [966, 630], [1200, 800], [1132, 724], [1440, 999],
    ]),
  },
  {
    slug: "radisson",
    name: "Radisson Hotel",
    location: { az: "Norveç", en: "Norway", ru: "Норвегия", tr: "Norveç" },
    photos: P("radisson", [[1199, 800], [1199, 800], [1199, 800], [1200, 800], [1198, 800]]),
  },
  {
    slug: "xezri",
    name: "Xəzri Resort Hotel",
    location: { az: "Bilgəh, Bakı", en: "Bilgah, Baku", ru: "Бильгя, Баку", tr: "Bilgeh, Bakü" },
    photos: P("xezri", [
      [1280, 853], [1200, 797], [1200, 800], [1280, 853], [1280, 853], [1024, 680], [1024, 768],
    ]),
  },
];

export const collection: Photo[] = Array.from({ length: 15 }, (_, i) => ({
  src: `/images/collection/${String(i + 1).padStart(2, "0")}.webp`,
  width: i === 2 ? 2000 : 1500,
  height: i === 2 ? 1500 : 2000,
}));

export const showroom: Photo = { src: "/images/showroom.webp", width: 936, height: 809 };
