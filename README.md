# Harem Pərdə — web sitesi

Bakü'deki Harem Pərdə perde ve tekstil atölyesinin tek sayfalık tanıtım sitesi.
Next.js 16 (pages router), React 19, Tailwind CSS 3. Dört dil: AZ (varsayılan), EN, RU, TR.

## Çalıştırma

```bash
yarn install
yarn dev      # http://localhost:3000
yarn build    # production build
yarn start
```

Node 24 gerekir (`package.json` → `engines`).

## Yapı

```
src/
  pages/            index (ana sayfa), connect (Instagram link sayfası), 404
  components/       bölümler: Hero, Intro, Projects, Collection, References, About, Process, Contact
  data/
    site.ts         telefon, WhatsApp, Instagram, harita konumu
    media.ts        proje galerileri ve kumaş koleksiyonu (görsel yolları + boyutları)
    references.ts   referans listesi (kategoriye göre)
  locales/          az / en / ru / tr metinleri (aynı anahtar yapısı)
public/
  images/           collection/, projects/<proje>/, hero ve mağaza görselleri (WebP)
  videos/           hero videoları (masaüstü 16:9, mobil 9:16)
```

## Sık yapılan değişiklikler

- **Metin değiştirmek:** `src/locales/*.json`. Dört dosyada da aynı anahtar bulunmalı (TypeScript kontrol eder).
- **Yeni proje eklemek:** görselleri `public/images/projects/<slug>/01.webp, 02.webp…` olarak koyun,
  `src/data/media.ts` içindeki `projects` dizisine ekleyin. İlk görsel kapak olarak kullanılır.
- **Referans eklemek:** `src/data/references.ts`. Ana sayfadaki proje sayısı buradan otomatik hesaplanır.
- **İletişim bilgileri:** `src/data/site.ts`.

Görselleri en fazla ~2000 px uzun kenar ve WebP olarak eklemek siteyi hızlı tutar; `next/image` her cihaza uygun boyutu ayrıca üretir.

## Ortam değişkeni

`NEXT_PUBLIC_SITE_URL=https://alan-adiniz.az` — sosyal medya önizlemelerinde (Open Graph) görselin tam adresle gitmesi için tanımlayın.
