const lat = 40.39869961341967;
const lng = 49.83360312874319;

export const site = {
  name: "Harem Pərdə",
  company: "AYTEKS MMC",
  founded: 2004,
  phone: "+994505606173",
  phoneDisplay: "+994 50 560 61 73",
  whatsapp: "https://wa.me/994505606173",
  instagram: "https://www.instagram.com/haremperde_baku/",
  instagramHandle: "@haremperde_baku",
  geo: { lat, lng },
  mapUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
  /** Set NEXT_PUBLIC_SITE_URL (e.g. https://haremperde.az) so social previews get absolute URLs. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, ""),
};
