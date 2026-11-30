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
  dashboard/        fiyat paneli bileşenleri ve metinleri (az / tr)
  server/           veritabanı, giriş, fiyat listesi okuyucusu (reader/) — yalnız sunucuda çalışır
  pages/dashboard/  fiyat paneli sayfaları (giriş: sitenin sağ üstündeki simge; arama motorlarına kapalı)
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

## Fiyat paneli (`/dashboard`)

Fabrikaların fiyat listeleri, manat ve satış fiyatı hesabı. Kayıt sayfası yoktur; hesaplar komutla açılır.

| | Süper admin | Satış danışmanı |
| --- | --- | --- |
| Tüm ürünler, firma tabloları | liste fiyatı, manat, satış | yalnız satış fiyatı |
| Arama, cins filtresi, hesap | var | var |
| Çarpan, zam / indirim, kesim/top seçimi, kur | değiştirir | görmez |
| PDF / Excel dosyaları, listeler, şifreler | yönetir | giremez |

Satış danışmanı için liste fiyatı, kur, çarpan ve admin notları sunucudan hiç gönderilmez.

**Satış fiyatı** = 1 metre fiyatı × kur × çarpan, üstüne geçerli zam ve indirimler.

- Para birimleri: dolar, euro, Türk lirası. Kurlar her gün Azerbaycan Merkez Bankası'ndan (cbar.az) alınır, istenirse elle yazılır.
- Kesim ve top fiyatı olan ürünlerde hangisinin kullanılacağı Ayarlar'da seçilir; biri yoksa öteki kullanılır. Top fiyatı bir metrenin fiyatıdır.
- Metre fiyatı yazmıyorsa hesaplanır: toplam top fiyatı ÷ top metresi veya m² fiyatı × en. Panolar adet fiyatıyla gösterilir (`src/lib/pricing.ts`).

**Zam / İndirim sekmesi:** bütün firmalara ya da tek firmaya yüzde olarak zam veya indirim. Yalnız satış fiyatını etkiler, üst üste çarpılır,
"Kaldır" ile eski fiyata dönülür.

**Oturum:** cihazda bir kez girilir; kullanıldıkça oturum bir yıla uzar, "Çıkış" denene kadar şifre sorulmaz. Şifre değişince o hesap öteki cihazlarda kapanır.

**Büyük yazı:** sağ üstteki üç A ile yazı boyutu seçilir, o cihazda hatırlanır. Paneldeki bütün ölçüler `rem` olduğu için birlikte büyür.

**Firmalar sekmesi:** firma ekleme, adını değiştirme, silme; her firmanın altında listelerini ekleme ve silme. Firma silinince listeleri,
ürünleri ve dosyaları da kalıcı silinir.

**Dosya okuma:** PDF ve Excel dosyalarını panelin kendi okuyucusu okur (`src/server/reader/`); dış servis, anahtar ya da ücret yoktur.
Tabloyu bulur, her sütunun ne olduğunu tahmin eder. Yanlış tahmin, listenin sayfasındaki "Dosyadaki sütunlar" bölümünden düzeltilip yeniden okunur.
Okuma bitince ikinci bir sayım yapılır (`src/server/reader/check.ts`): dosyada basılı bütün fiyatlar tablodan bağımsız sayılır, hiçbir üründe
çıkmayan fiyatlar ve alınmayan satırlar listenin sayfasında gösterilir; tek tuşla ürün olarak eklenir ya da "Gerek yok" denir.
Para birimi yazmayan listede hangi para olduğu sorulur. Resim olarak taranmış PDF okunamaz; firmadan Excel ya da normal PDF istenir veya ürünler elle yazılır.

**Farklı listeler:** panelde yeri olmayan bir sütun (ör. Martindale, rapor, yıkama) o firmanın tablosuna
kendi başlığıyla ek sütun olarak gelir (`products.extra`); fiyata benzeyen ek sütunlar satış danışmanına gönderilmez (`src/lib/extra.ts`).

**Yıllık yenileme:** Firmalar → firmanın yanında Liste ekle → PDF ya da Excel (.xlsx) yükle → satırları kontrol et (eski fiyat ve % değişim yanında görünür) →
"Yerine geçtiği liste"yi seç → Yayınla. Eski liste ve dosyası arşivde kalır.

### Kurulum

1. Postgres veritabanı açın (ör. [Neon](https://neon.com)) ve bağlantı adresini alın.
2. `.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun; aynı değerleri hosting paneline de girin.
   - `DATABASE_URL` — zorunlu. Tablolar ilk açılışta kendiliğinden oluşur.
3. Hesapları açın (şifreyi komut sorar; aynı komut şifre sıfırlar):

   ```bash
   yarn user kullanici1 admin "Ad Soyad"
   yarn user kullanici2 admin "Ad Soyad"
   yarn user user worker "Ad Soyad"
   ```

4. Hazır listeleri yükleyin. `.data/import` klasöründe `lists.json` ve orijinal dosyalar durur; fabrika fiyatları içerdiği için git'e girmez.

   ```bash
   yarn import:lists          # ne yapılacağını gösterir
   yarn import:lists --yes    # DATABASE_URL'deki veritabanına yazar
   ```

   Aynı firma ve liste adı tekrar yüklenirse yayındakinin yerine geçer, eskisi arşive gider.

### Yerelde deneme

`DATABASE_URL` yokken `yarn dev`, `.data/` içinde gömülü bir Postgres kullanır. Dev sunucusu kapalıyken:

```bash
yarn seed:dev --accounts   # deneme hesapları (scripts/dev-users.json); --accounts olmadan örnek fabrikalar da
yarn import:lists          # gerçek listeler
```

`seed:dev` gömülü veritabanını boşaltır, gerçek veritabanında çalışmaz.
