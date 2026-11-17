import type { Dict } from "@/i18n";

type CategoryKey = keyof Dict["references"]["categories"];

/** Project names are proper nouns and stay in Azerbaijani in every language. */
export const references: { key: CategoryKey; items: string[] }[] = [
  {
    key: "gov",
    items: [
      "Azərbaycan Respublikası Kənd Təsərrufatı Nazirliyi",
      "Azərbaycan Respublikası Ekologiya və Təbii Sərvətlər Nazirliyi",
      "Azərbaycan Respublikası Daxili İşlər Nazirliyi, Çevik Polis Alayı",
      "DİN Daxili Qoşunlarının Bərdə kazarması",
      "Ədliyyə Nazirliyi, Qeydiyyat və Notariat Baş İdarəsi",
      "Vergilər Nazirliyinin Vahid Pəncərə Sistemi (13 rayon)",
      "Dövlət Miqrasiya Xidmətinin inzibati binası",
      "Azərbaycan Milli Elmlər Akademiyası",
      "Dövlət Sərhəd Xidməti Akademiyası",
      "Sərhəd Qoşunları Akademiyası",
      "Sərhəd Qoşunları Goradil qəsəbəsi istirahət kompleksi",
      "Tacikistanda Azərbaycan Respublikasının Səfirliyi",
      "Quba Rayon İcra Hakimiyyəti",
      "İmişli Rayon İcra Hakimiyyəti",
      "Tərtər Heydər Əliyev Mərkəzi",
      "Siyəzən Heydər Əliyev Mərkəzi",
      "Qaradağ Heydər Əliyev Mərkəzi",
      "Gürcüstan, Dmanisi Heydər Əliyev Muzeyi",
      "Səbail Rayon Prokurorluğu",
      "Salyan Rayon Prokurorluğu",
      "Səbail Rayon Polis İdarəsi",
      "Abşeron Rayon Polis İdarəsi",
      "Yevlax Rayon Vergilər İdarəsi",
      "Şirvan Şəhər Vergilər İdarəsi",
    ],
  },
  {
    key: "museums",
    items: [
      "Ağcabədi", "Bərdə", "Biləsuvar", "Daşkəsən", "Göygöl", "Hacıqabul", "Lənkəran", "Mingəçevir",
      "Oğuz", "Qəbələ", "Saatlı", "Sabirabad", "Samux", "Şəmkir", "Tovuz", "Zaqatala",
    ].map((city) => `${city} Heydər Əliyev Muzeyi`),
  },
  {
    key: "culture",
    items: [
      "Daşkəsən rayonu Prezident iqamətgahı",
      "Sumqayıt Kimyaçılar Mədəniyyət Sarayı",
      "Şəki Olimpiya İdman Kompleksi",
      "Qazax Ədəbiyyat Muzeyi",
      "Qazax Gənclər Mərkəzi",
      "Qazax Uşaq Əyləncə Mərkəzi",
      "Qazax Yeni Azərbaycan Partiyası inzibati binası",
      "Sabirabad Gənclər Mərkəzi",
      "Göygöl Gənclər Mərkəzi",
      "Göygöl Uşaq Əyləncə Mərkəzi",
      "Quba Gənclər Mərkəzi",
    ],
  },
  {
    key: "hospitality",
    items: [
      "Meysari Grand Hotel & Spa, Şamaxı",
      "Fairmont Hotel, Bakı",
      "Chenot Palace Qəbələ — villalar",
      "Ağalı Hotel, Zəngilan",
      "Radisson Hotel, Norveç",
      "Mariana Trench Hotel, Restaurant & Spa",
      "DİN Xəzri otel və istirahət mərkəzi, Bilgəh",
      "Park Yasamal — COP29 layihəsi",
      "Bağçalı Saray",
      "Dad House, Lənkəran",
      "Dad House Residence, Lənkəran",
      "Baku White City Residence",
    ],
  },
  {
    key: "corporate",
    items: [
      "SOCAR Balaxanı inzibati binaları",
      "Kontakt Home mağazalar şəbəkəsi",
      "Bayraktar Bakı ofisi",
      "Bayraktar hərbi hissə 1 və 2",
    ],
  },
];

export const referenceCount = references.reduce((sum, c) => sum + c.items.length, 0);
