# CityRush — Eskişehir Sokak Hakimiyeti

# Grup Bilgileri
Melik Eren Uçan
Ön Yüz Yazılım Geliştirme

## Proje Özeti

CityRush, Eskişehir haritasını H3 altıgen bölgelerine bölen, konum tabanlı görevlerle (CHECK_IN / keşif / taktik) oyuncuların XP, Influence (etki) ve bölge sahipliği kazandığı rekabetçi bir şehir oyunudur. Uygulama Next.js (App Router) üzerinde çalışır; kimlik doğrulama, PostgreSQL veritabanı ve gerçek zamanlı senkronizasyon Supabase ile sağlanır.

- **Canlı URL:** https://cityrush-ten.vercel.app
- **GitHub Deposu:** https://github.com/erenstranze/cityrush
- **Aktif Şehir:** Eskişehir, Türkiye (`39.77139, 30.51833`)

## CityRush Ne Yapar?

- **H3 Bölge Sistemi:** Şehir, 8 oynanabilir bölgeye (Adalar/Porsuk, Odunpazarı, Gar, Sazova, Şirintepe, Batıkent, Vişnelik, Çamlıca) ve bu bölgelerin H3 hücrelerine ayrılır. Harita MapLibre GL JS ile çizilir; bölge sahipliği "sahipsiz / benim / rakibin" renk durumlarıyla gösterilir.
- **Konum Tabanlı Görevler (CHECK_IN):** 16 aktif görev vardır (8 CHECK_IN, 6 EXPLORE, 2 TACTICAL). CHECK_IN görevleri yalnızca harita üzerinden, cihaz GPS'i ile başlatılıp doğrulanabilir; listeden doğrudan tamamlanamaz.
- **Sunucu Otoriteli Oyun Mantığı:** Görev başlatma/tamamlama, GPS doğrulaması (50 m CHECK_IN yarıçapı, en fazla 60 m doğruluk toleransı), XP, seviye, Influence, bölge sahipliği, aktivite akışı ve bildirimler yalnızca Next.js API route'ları içindeki Drizzle transaction'ları ile yazılır. İstemci yalnızca enlem/boylam/doğruluk gönderir; XP, Influence, mesafe, territoryId veya tamamlanma sonucu gönderemez.
- **Rekabet:** Liderlik tablosu (tüm zamanlar / haftalık), Dashboard'daki sıralama ve "öndeki oyuncuya kalan XP" bilgisi, bölge sahipliği ve Influence yarışı.
- **Canlı Senkronizasyon:** Supabase Realtime (`postgres_changes`) ile bölgeler, Influence, aktivite ve bildirimler sekmeler arasında otomatik yenilenir.
- **Demo Yarışı:** 6 demo oyuncu (`demo_player_01`–`demo_player_06`) gerçekçi XP, Influence, bölge sahipliği ve aktivite geçmişiyle seed edilir; gerçek oyuncu verilerine dokunulmaz.
- **Hesap Yönetimi:** E-posta/şifre ile kayıt ve giriş, profil düzenleme (görünen ad, biyografi, avatar rengi), bildirimler, çıkış.
- **Eskişehir Tanıtımı:** Giriş sayfası CityRush'ın ne yaptığını, Eskişehir bölge/görev sayılarını ve giriş/kayıt aksiyonlarını gösterir.

## Teknoloji Yığını ve Sürümler

### Framework ve Kütüphaneler

| Katman | Teknoloji | Sürüm (`package.json`) |
| --- | --- | --- |
| Framework | Next.js (App Router, `cacheComponents`, `proxy` middleware) | 16.5.0 |
| UI | React / React DOM | 19.3.1 |
| Dil | TypeScript | ^5 |
| Stil | Tailwind CSS (+ `@tailwindcss/postcss`) | 4.3.3 |
| Bileşenler | shadcn/ui, Radix UI, lucide-react | shadcn ^4.24.0, radix-ui ^1.8.1, lucide-react ^1.87.0 |
| Veri Çekme | TanStack Query | ^5.108.4 |
| Form / Doğrulama | react-hook-form, zod, @hookform/resolvers | ^7.92.0, ^4.6.7, ^7.0.10 |
| Harita | MapLibre GL JS | ^6.20.0 |
| H3 | h3-js | ^4.5.0 |
| ORM / DB Sürücüsü | Drizzle ORM, postgres | ^0.45.4, ^4.2.0 |
| Backend / Auth / Realtime | Supabase JS, @supabase/ssr | ^2.120.0, ^0.12.7 |
| Bildirim / Tema | sonner, next-themes | ^2.0.8, ^0.4.6 |
| Test | Vitest, @playwright/test | ^5.1.2, ^1.65.2 |
| Lint | ESLint + eslint-config-next | ^10, 16.5.0 |
| CLI Araçları | tsx, drizzle-kit, dotenv | ^4.23.15, ^0.31.11, ^18.0.10 |

### Harici Servisler

- **Supabase Cloud:** PostgreSQL veritabanı, Auth (e-posta/şifre), Row Level Security, Realtime (PostgreSQL WAL `postgres_changes`).
- **OpenFreeMap:** Varsayılan harita altlığı (`https://tiles.openfreemap.org/styles/dark`, API anahtarı gerekmez).
- **MapTiler (opsiyonel):** `NEXT_PUBLIC_MAPTILER_KEY` veya `NEXT_PUBLIC_MAP_STYLE_URL` tanımlanırsa alternatif harita stili.
- **Vercel:** Production hosting ve otomatik deploy (GitHub push ile).

## Gereksinimler

- **Node.js:** >= 20.9.0 (Next.js 16.5 gereksinimi; geliştirme Node 22.23.1 ve npm 12.2.3 ile doğrulanmıştır)
- **npm:** Node ile gelen npm (lockfile `package-lock.json`)
- **Supabase hesabı ve projesi:** Auth + PostgreSQL + Realtime
- Ağ erişimi: Supabase ve harita tile'ları için (çevrimdışı ortamda harita altlığı düşse bile H3 bölgeleri çalışır)

## Kurulum

```bash
git clone https://github.com/erenstranze/cityrush.git
cd cityrush
npm install
cp .env.example .env.local
# .env.local içindeki değerleri kendi Supabase projenizle doldurun
```

### `.env.example` Açıklaması

`.env.example` yalnızca güvenli yer tutucular içerir; gerçek anahtar, şifre veya token içermez. `.env.local` (ve diğer `.env*` dosyaları, `.env.example` hariç) `.gitignore` tarafından dışlanır ve depoya/ZIP'e eklenmemelidir.

| Değişken | Zorunlu | Amaç | Nereden Alınır |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Evet | Supabase proje URL'i; Auth, Realtime ve istemci okumaları için | Supabase Dashboard → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Evet | Supabase anon (public) anahtarı; RLS korumalı istemci erişimi | Supabase Dashboard → Project Settings → API → anon/public key |
| `DATABASE_URL` | Evet | Drizzle ORM, migration ve seed için PostgreSQL bağlantı dizesi | Supabase Dashboard → Connect → Session/Direct URI (migration) veya Transaction Pooler (`?pgbouncer=true`) (runtime) |
| `NEXT_PUBLIC_MAP_STYLE_URL` | Hayır | Özel MapLibre stil URL'i (OpenFreeMap varsayılanını ezer) | Kendi tile/stil sağlayıcınızdan (örn. OpenFreeMap / MapTiler / Mapbox uyumlu stil) |
| `NEXT_PUBLIC_MAPTILER_KEY` | Hayır | `NEXT_PUBLIC_MAP_STYLE_URL` yoksa MapTiler Dataviz Dark stil anahtarı | MapTiler hesabı → API Keys |
| `E2E_TEST_EMAIL` / `E2E_TEST_PASSWORD` | Hayır (test) | Playwright kayıt akışı testi için test e-postası/şifresi | Test hesabınız / test ortamınız |
| `E2E_USER_EMAIL` / `E2E_USER_PASSWORD` | Hayır (test) | Playwright giriş + CHECK_IN akışı testi için hazır test hesabı | Test hesabınız |
| `E2E_BASE_URL` | Hayır (test) | Playwright hedef URL'i (varsayılan `http://127.0.0.1:3110`) | Test ortamınız |
| `ALLOW_PLAYER_PROGRESS_RESET` | Hayır (CLI) | Yalnızca admin sıfırlama CLI'ını açmak için `true` | Sadece manuel admin işlemi |

> `NEXT_PUBLIC_*` değişkenleri tarayıcıya açıktır; `service_role` anahtarı veya veritabanı şifresi asla `NEXT_PUBLIC_` önekli değişkene yazılmamalıdır.

## Supabase ve Veritabanı Kurulumu

1. Supabase'de yeni bir proje oluşturun. Auth → Providers → Email sağlayıcısını açın (kayıt akışını test ederken e-posta doğrulamasını geliştirme ortamı için kapatabilirsiniz; production'da doğrulama önerilir).
2. `.env.local` dosyasını doldurun (yukarıdaki tablo).
3. Veritabanı şemasını Supabase SQL migration'ları ile uygulayın:

```bash
npm run db:supabase:setup
```

Bu komut `supabase/migrations/` altındaki tüm `.sql` dosyalarını sırayla ve idempotent olarak uygular:

- `0001_auth_profile_trigger.sql` — `auth.users` → `public.profiles` otomatik profil trigger'ı
- `0002_rls_policies.sql` — Row Level Security: istemci yalnızca public state okur; oyun state değişiklikleri yalnızca sunucu route'larından yapılır
- `0003_realtime_publication.sql` — Realtime yayını (profiles, territories, territory_influences, activity_events, notifications vb.)
- `0004_profile_column_security.sql` — `profiles.auth_user_id` sütununu istemciden gizleme
- `0005_city_territories.sql` — Eskişehir şehir verisi / legacy şema geçişi

### Migration'lar

- **Supabase SQL migration'ları:** `supabase/migrations/` (yukarıdaki komutla uygulanır; RLS, trigger ve realtime ayarları buradadır).
- **Drizzle migration'ları:** `drizzle/0000_...`–`0002_...` (`drizzle.config.ts`, şema `src/db/schema.ts`). Gerekirse `npm run db:migrate` ile Drizzle migration'ları uygulanabilir; şema değişikliği sonrası `npm run db:generate` yeni migration üretir. `npm run db:push` ve `npm run db:studio` da mevcuttur.

### Veri Tabanı Tabloları (Drizzle şeması)

`profiles`, `territories`, `territory_influences`, `missions`, `mission_completions`, `mission_sessions`, `activity_events`, `notifications` (+ PostgreSQL enum'ları: `territory_difficulty`, `mission_category`, `mission_session_status`, `activity_type`, `notification_type`).

## Seed / Demo Verisi

```bash
npm run db:seed:eskisehir   # veya: npm run db:seed
```

Seed işlemi **idempotenttir** (tekrar çalıştırılabilir, kopya üretmez):

- 8 Eskişehir bölgesi ve 16 görevi upsert eder.
- 6 demo oyuncuyu (`demo_player_01`–`demo_player_06`) deterministik XP, seviye, Influence, bölge sahipliği, tamamlama, aktivite ve bildirim verisiyle oluşturur/günceller.
- Yalnızca `demo_player_*` verisini yeniler; gerçek oyuncuların profili, tamamlamaları, Influence'ı ve bölge sahipliği korunur.
- Demo oyuncular liderlik tablosunda görünür, Influence ve bölge sahipliğine sahiptir, aktivite akışına düşer; haritada farklı bölgeler farklı sahiplerde görünür.
- Demo verisi olmadan sadece şehir verisi için: `npm run db:seed:eskisehir -- --no-demo`
- `--reset` güvenlik nedeniyle devre dışıdır; mevcut kullanıcı/geçmiş silinmez.

### Gerçek Hesap İlerlemesini Sıfırlama (Admin CLI)

Yalnızca tek bir gerçek (auth destekli) hesabın görev ilerlemesini sıfırlar; demo hesaplar, şehir seed'i ve diğer profiller korunur. Web route'u yoktur.

```bash
ALLOW_PLAYER_PROGRESS_RESET=true npm run db:reset-player -- --username <username> --confirm RESET:<username> --apply
```

Hedef seçimi (`--username` veya `--profile-id`) tam olarak bir tane olmalıdır. `--apply` ve `ALLOW_PLAYER_PROGRESS_RESET=true` zorunlu güvenlik kapılarıdır; `--confirm` değeri tam olarak `RESET:<username>` olmalıdır.

## Geliştirme

```bash
npm run dev
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın. Kök sayfa (`/`) giriş/landing sayfasıdır; oturum açtıktan sonra `/dashboard`, `/map`, `/missions`, `/leaderboard`, `/activity`, `/notifications`, `/profile` rotaları kullanılabilir.

Faydalı komutlar:

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Next.js geliştirme sunucusu (localhost:3000) |
| `npm run build` | Production build (`next build --webpack`) |
| `npm run start` | Production sunucusu |
| `npm run typecheck` | TypeScript tip kontrolü (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm test` | Vitest birim testleri |
| `npm run test:watch` | Vitest izleme modu |
| `npm run test:e2e` | Playwright E2E testleri |
| `npm run db:seed:eskisehir` | İdempotent Eskişehir + demo seed |
| `npm run db:supabase:setup` | Supabase SQL migration'larını uygula |
| `npm run db:reset-player` | Tek gerçek hesabın ilerlemesini sıfırla (admin CLI) |

## Production Build ve Deploy

```bash
npm run build
npm run start
```

### Vercel Deploy Süreci

- Proje Vercel'e bağlıdır (`.vercel/project.json`, proje adı `cityrush`) ve `main` dalına push edilen commit'ler otomatik olarak production'a deploy edilir.
- Vercel → Project Settings → Environment Variables altında `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL` (ve varsa opsiyonel harita değişkenleri) tanımlanmalıdır. Bu değerler depoda tutulmaz.
- Alternatif manuel deploy: Vercel CLI ile `vercel --prod` (Vercel hesabına giriş yapılmış olmalıdır).
- Deploy sonrası sağlık kontrolü: `GET https://cityrush-ten.vercel.app/api/health` → `{ status: "ok", app: "CityRush", ... }`.

**Canlı URL:** https://cityrush-ten.vercel.app

## Testler ve Kalite Kontrolleri

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

- **Birim testleri (Vitest):** 11 test dosyası, 104 test. Kapsam: görev oturumu/sunucu otoritesi (`mission-session`, `mission-engine`), oyun kuralları/XP/seviye (`game-rules`), RLS güvenlik kuralları (`rls-security`), demo seed planı (`demo-seed-plan`), Eskişehir H3 seed doğrulaması (`eskisehir-h3-seed`), aktivite akışı, liderlik servisi, dashboard navigasyonu, auth doğrulamaları, hesap sıfırlama.
- **E2E testleri (Playwright):** `tests/e2e/auth.spec.ts` ve `tests/e2e/missions.spec.ts`. Korunan rotaların `/login`'e yönlendirmesi ve yetkisiz API isteklerinin 401 dönmesi her ortamda çalışır. Canlı kayıt / giriş / CHECK_IN akışları yalnızca `E2E_TEST_EMAIL` / `E2E_USER_EMAIL` gibi test değişkenleri tanımlıysa çalışır (production kullanıcılarını kirletmemek için aksi halde atlanır). Playwright `next start -p 3110` ile çalışır; önce `npm run build` gerekir.

## API Yapısı (Özet)

| Route | Metot | Yetki | Açıklama |
| --- | --- | --- | --- |
| `/api/health` | GET | Public | Sağlık ve yapılandırma durumu |
| `/api/auth/register` | POST | Public | Supabase kayıt + profil oluşturma |
| `/api/auth/login` | POST | Public | E-posta/şifre girişi |
| `/api/auth/logout` | POST | Oturum | Çıkış |
| `/api/missions` | GET | Oturum | Aktif görevler + oyuncu durumu |
| `/api/missions/[missionId]/start` | POST | Oturum | CHECK_IN oturumu başlat (sunucu hedef/konum doğrular) |
| `/api/missions/[missionId]/complete` | POST | Oturum | Görev tamamla / CHECK_IN doğrula (sunucu XP, Influence, sahiplik, aktivite, bildirim yazar) |
| `/api/territories` | GET | Oturum | H3 bölgeleri + sahiplik |
| `/api/territories/[slug]` | GET | Oturum | Bölge detayı, görevler, aktivite |
| `/api/leaderboard` | GET | Oturum | Liderlik tablosu (`all` / `week`) |
| `/api/activity` | GET | Public | Aktivite akışı |
| `/api/notifications` | GET/PATCH | Oturum | Bildirimler / okundu işaretleme |
| `/api/profile` | GET/PATCH | Oturum | Profil getir / güncelle |

### CHECK_IN Güvenlik Modeli

1. İstemci yalnızca `latitude`, `longitude`, `accuracy` (ve doğrulanmış hedef) gönderir; Zod şeması istemciden gelen `xp`, `influence`, `distance`, `territoryId`, `inRange`, `completed` gibi alanları reddeder.
2. Sunucu görev hedefini veritabanından okur, mesafeyi Haversine ile kendisi hesaplar (CHECK_IN yarıçapı 50 m, kabul edilen maksimum doğruluk 60 m), oturum süresini ve tekrar/cooldown kurallarını uygular.
3. XP, seviye, Influence, bölge sahipliği (eşik aşımı), aktivite kaydı ve bildirimler tek bir Drizzle transaction'ında yazılır.
4. RLS politikaları istemcinin bu tabloları doğrudan yazmasını engeller; Supabase Realtime yalnızca cache invalidation için kullanılır.

## Bilinen Sorunlar ve Sınırlamalar

- **Ekip / Künye bilgisi:** Depoda ekip üyelerinin Ad Soyad ve Bölüm bilgileri yer almıyor; canlı uygulamadaki giriş sayfasında ve bu README'de ekip bölümü bu bilgi tamamlanana kadar yer tutucudur (aşağıya bakın).
- **Coğrafi kapsam:** Şu anda yalnızca Eskişehir aktif oynanabilir şehirdir (`src/lib/city-config.ts`). Çoklu şehir desteği henüz yoktur.
- **Check-in testi:** CHECK_IN görevinin uçtan uca canlı doğrulaması gerçek GPS/konum simülasyonu gerektirir; otomatik E2E testi test hesabı ve uygun konum verisi olmadan atlanır.
- **Harita altlığı:** OpenFreeMap erişilemezse harita koyu arka plana düşer; H3 bölgeleri yine çalışır (kullanıcıya bilgi notu gösterilir).
- **E-posta doğrulama:** Supabase proje ayarına bağlıdır; doğrulama açıksa yeni kayıtlar giriş öncesi e-posta onayı ister.
- **Büyük ölçek / gerçek zamanlı yük:** Tek şehir ve sınırlı demo verisi için tasarlanmıştır; yüksek eşzamanlı oyuncu yükü için ilave performans/rate-limit çalışması gerekir.
- **Demo hesaplar:** `demo_player_*` hesapları gerçek auth kullanıcısı değildir; yalnızca liderlik tablosu ve harita rekabeti için veri satırlarıdır.

## Ekip ve İş Bölümü

> **Eksik bilgi:** Bu depoda ekip üyelerinin adı, soyadı ve bölümüne dair doğrulanabilir bir kayıt bulunmamaktadır. Gerçek bilgiler uydurulmamıştır. Teslimden önce aşağıdaki tabloyu gerçek ekip bilgileriyle doldurun ve giriş sayfasına (`src/app/page.tsx`) aynı bilgileri ekleyin.

| Ad Soyad | Bölüm | Sorumluluk |
| --- | --- | --- |
| *(doldurulacak)* | *(doldurulacak)* | *(örn. oyun mantığı / arayüz / veritabanı / test)* |

## Güvenli ZIP Teslimi

Depoda `node_modules/`, `.next/`, `.git/`, `.vercel/`, test çıktıları, loglar, veritabanı dökümleri, anahtarlar ve `.env.local` gibi hassas/geçici dosyalar bulunur. Bunlar teslim ZIP'ine **dahil edilmemelidir**. `.gitignore` bu dosyaları Git'ten dışlar; aşağıdaki komutlar ZIP'i de güvenli biçimde üretir.

### Yöntem 1 — Önerilen: `git archive` (yalnızca commit edilmiş takip edilen dosyalar)

```bash
# Değişikliklerinizi commit ettikten sonra, depo dışından veya depo içinden:
git archive --format=zip --prefix=cityrush/ -o ../cityrush-teslim.zip HEAD
```

`git archive` yalnızca commit'lenmiş takip edilen dosyaları paketler; `.env.local`, `.git`, `node_modules`, `.next`, gizli anahtarlar ve commit edilmemiş dosyalar ZIP'e girmez. **Not:** Bu audit sırasında yapılan değişiklikler henüz commit edilmediyse önce commit edin, aksi halde ZIP'te eksik olurlar.

### Yöntem 2 — `zip` ile çalışma dizinini hariç tutma listesiyle paketleme

Depo klasörünün **üst dizininde** çalıştırın:

```bash
cd /Users/erenstranze/Projects
zip -r cityrush-teslim.zip cityrush \
  -x "cityrush/node_modules/*" \
     "cityrush/.next/*" \
     "cityrush/.git/*" \
     "cityrush/.vercel/*" \
     "cityrush/vendor/*" \
     "cityrush/venv/*" \
     "cityrush/.venv/*" \
     "cityrush/__pycache__/*" \
     "cityrush/dist/*" \
     "cityrush/build/*" \
     "cityrush/target/*" \
     "cityrush/bin/*" \
     "cityrush/obj/*" \
     "cityrush/coverage/*" \
     "cityrush/test-results/*" \
     "cityrush/playwright-report/*" \
     "cityrush/.env" \
     "cityrush/.env.local" \
     "cityrush/.env.*.local" \
     "cityrush/.env.production" \
     "cityrush/.env.development" \
     "cityrush/*.tsbuildinfo" \
     "cityrush/next-env.d.ts" \
     "cityrush/*.log" \
     "cityrush/*.pem" \
     "cityrush/*.key" \
     "cityrush/*.p12" \
     "cityrush/*.sql.gz" \
     "cityrush/*.dump" \
     "cityrush/*.backup" \
     "cityrush/*.zip" \
     "cityrush/*.tar" \
     "cityrush/*.tar.gz" \
     "cityrush/*.mp4" \
     "cityrush/*.mov" \
     "cityrush/*.psd" \
     "cityrush/.DS_Store" \
     "cityrush/**/.DS_Store"
```

> `.env.example` bilerek hariç tutulmamıştır; güvenli yer tutucular içerir ve teslimde kalmalıdır. ZIP'i teslim etmeden önce `unzip -l cityrush-teslim.zip | grep -E "node_modules|\.next/|\.git/|\.env\.local|\.env$|\\.pem$|\\.key$"` komutuyla kontrol edebilirsiniz (sonuç boş olmalıdır).

## Lisans / Kaynak

Bu proje Eskişehir şehir hakimiyeti konsepti üzerine geliştirilmiş bir öğrenci/teslim projesidir. Harita altlığı OpenFreeMap, harita motoru MapLibre GL JS, konum sistemi H3 (Uber h3-js) kullanır. Bağımlılık lisansları ilgili paketlerin lisanslarına tabidir.
