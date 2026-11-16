# CLAUDE.md — Gym Tracker

Kişisel, **offline-first** bir **vücut geliştirme antrenman takip uygulaması**. **Android** için yüklenebilir bir **PWA** olarak geliştiriliyor ve tek bir kişi (repo sahibi) tarafından kullanılıyor. Veriler telefonda, IndexedDB'de duruyor ve **asıl kaynak telefon**. Giriş yapılmışsa bir kopyası Supabase'e senkronize edilir (bkz. §5 Senkronizasyon).

- Repo: `CGNN12/gym-tracker` (private). Canlı site: https://gym-tracker.cagannergis.workers.dev (`main`'den otomatik deploy edilir).
- Uygulama dili **İngilizce**: arayüz metinleri, egzersiz adları, kod, isimlendirmeler ve kod içi yorumlar.
- Kullanıcıyla **Türkçe** konuş. **Commit mesajları, PR başlıkları ve PR açıklamaları Türkçe yazılır.** Conventional-commit önekleri (`feat:`, `fix:`, `ci:`, `docs:`, `chore:`) İngilizce kalır.

---

## 1. Çalışma kuralları (önce bunu oku, bunlar kesin kurallar)

Kullanıcı her PR'ı kendisi review edip merge eden bir **junior developer**. Bu kurallar kullanıcının açık geri bildirimlerinden çıktı:

1. **Kullanıcı açıkça "başla" demeden koda dokunma, dosya değiştirme.** "Onay", "yap" gibi açık bir ifade gerekir. Sorularına cevap vermesi ya da bir fikre katılması onay değildir. Önce kısa bir plan sun (ne yapılacak, hangi dosyalar, neden), sonra bekle.
2. **Her iş kendi branch'inde ve kendi PR'ında yapılır. `main`'e asla doğrudan iş commit'lenmez.**
   - Güncel `main`'den branch aç: `git switch main && git pull --ff-only`.
   - İsimlendirme: `feat/…`, `fix/…`, `ci/…`, `docs/…`, `chore/…`.
3. **Review'u ve merge'ü kullanıcı yapar.** Sen asla merge etmezsin, auto-merge'ü açmazsın. PR'ı açtıktan sonra dur ve "merge ettim" demesini bekle.
4. **PR'ları küçük ve tek konulu tut.** İş büyükse bölmeyi öner. Örneğin "arayüz iskeleti" ile "Egzersizler sayfası" iki ayrı PR oldu.
5. **Arayüz/tasarım değişikliklerinde tasarım onayı PR açılmadan *önce* alınır.**
   - Uygulamayı çalıştır ve kullanıcının **telefonunda** denemesini sağla (bkz. §9).
   - Geri bildirimlerine göre düzelt.
   - "Uygun" dedikten sonra commit at ve PR'ı aç.
6. **"Neden"i açıkla.** Türkçe PR açıklamaları şunları içermeli:
   - ne değişti
   - dosyaların önerilen okuma sırası
   - açık olmayan kararlar ve gerekçeleri
   - gerekiyorsa kontrast ve performans ölçümleri
   - nasıl test edildiği ve **neyin test edilemediği**

   Anlaşılır ve samimi ol, tepeden bakma.
7. **Dürüst raporla.** Bir şey başarısız olduysa ya da doğrulanamadıysa bunu söyle. Beklenmedik bir şey bulursan (tanımadığın commit'ler, bilinmeyen branch'ler, commit'lenmemiş değişiklikler) işlem yapmadan önce dur ve kullanıcıya haber ver.
8. **Deploy sadece `main`'den, CD ile yapılır.**
   - `wrangler deploy`'u asla elle çalıştırma.
   - `npm run deploy` script'ini geri ekleme. Bir feature branch'ten yanlışlıkla deploy yapıldıktan sonra bilerek kaldırıldı.
9. **Secret'lara asla dokunma.**
   - Cloudflare API token'ı ve account ID sadece GitHub repo secret'larında durur: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
   - Kullanıcıdan bunları sohbete ya da bir dosyaya yapıştırmasını isteme.
   - Var olup olmadıklarını `gh secret list` ile kontrol edebilirsin. Bu komut sadece isimleri gösterir.

---

## 2. Teknoloji yığını

| Alan | Seçim | Notlar |
| --- | --- | --- |
| Framework | React 19 + TypeScript 6 + Vite 8 | Temel olarak `npm create vite` react-ts şablonu |
| UI kütüphanesi | **HeroUI v3** (`@heroui/react`, `@heroui/styles`) | NextUI'ın yeni adı HeroUI. **v3, v2'den çok farklı** (bkz. §8). Provider gerekmez |
| Stil | Tailwind CSS v4 (`@tailwindcss/vite`) | Renk değişkenleri HeroUI'den gelir, `src/theme.css`'te ezilir |
| Animasyon | **Motion** (`motion`, import yolu `motion/react`) | Ortak ayarlar `src/lib/motion.ts`'te |
| Veri | Dexie 4 (IndexedDB) + `dexie-react-hooks` (`useLiveQuery`) | Offline-first, asıl kaynak |
| Bulut kopyası | Supabase (`@supabase/supabase-js`), e-posta + şifre girişi | Şema ve RLS `supabase/migrations/`'ta. URL ve publishable key kodda (herkese açık, RLS korur) |
| Yönlendirme | React Router 7. Import yolu **`react-router`** (`react-router-dom` değil) | `BrowserRouter` `main.tsx`'te |
| İkonlar | `@gravity-ui/icons` | HeroUI dokümanlarının kullandığı set. Bir ismin var olup olmadığını kontrol et: `ls node_modules/@gravity-ui/icons/<İsim>.js` (ör. `Dumbbell` yok) |
| PWA | `vite-plugin-pwa` (autoUpdate service worker, manifest) + `@vite-pwa/assets-generator` | İkonlar `public/favicon.svg`'den üretilir |
| Hosting | Cloudflare Workers, sadece statik dosyalar (`wrangler.jsonc`, SPA yönlendirmesi) | CI tarafından deploy edilir |
| Lint | oxlint | React hook kurallarını da içerir. Ör. effect içinde senkron `setState`'i ve render sırasında değişken yeniden atamayı yakalar |
| Node | 22 (`.nvmrc`) | CI da aynı dosyayı kullanır |

---

## 3. Komutlar

```bash
npm run dev                  # geliştirme sunucusu (http://localhost:5173)
npm run build                # tsc -b (tip kontrolü) + vite build → dist/
npm run preview              # production build'i sunar (http://localhost:4173)
npm run lint                 # oxlint
npm run generate-pwa-assets  # PWA ikonlarını public/favicon.svg'den yeniden üretir
```

Her commit'ten önce `npm run build` **ve** `npm run lint` temiz geçmeli. Uyarı da olmamalı.

---

## 4. Proje yapısı

```
src/
  main.tsx               createBrowserRouter (data router, useBlocker için gerekli) + MotionConfig(reducedMotion="user") + requestPersistentStorage()
  App.tsx                appRoutes (JSX): <AppLayout> → /workouts /workouts/live /workouts/summary/:sessionId /workouts/:workoutId /exercises /history /history/:sessionId /settings; "/" ve "*" → /workouts
  navigation.ts          TABS (sırası sayfa geçiş yönünü belirler), tabIndexOf(), isTabRoot(), pathDepth(), KEEP_VIEW
  index.css              import sırası: tailwindcss → @heroui/styles → theme.css → heroui-fixes.css (SIRA ÖNEMLİ)
  theme.css              siyah/beyaz/yeşil/mavi tema (HeroUI değişkenlerinin ezilmesi) + Tailwind `rest` rengi + placeholder düzeltmesi
  heroui-fixes.css       HeroUI hataları için hedefli düzeltmeler (şu an: Drawer'ın sürükleyerek kapatılınca çıkış animasyonu)
  db/
    types.ts             Exercise, Workout, WorkoutExercise, TemplateSet, Session, SetLog, MUSCLE_GROUPS, EQUIPMENT
    workouts.ts          şablon kaydet/sil, aynı isim kontrolü, compareWorkouts (liste sırası) + reorderWorkouts, deleteExercise (egzersizi şablonlardan da temizler), set sabitleri
    sessions.ts          canlı antrenman: başlat (tek aktif), canlı durumu kaydet, bitir (SetLog'lar tek transaction'da), iptal, getPreviousSets; deleteSession (geçmişten, SetLog'larıyla)
    backup.ts            yedekleme: createBackup (bütün DB tek JSON, devam eden antrenman hariç), parseBackup (doğrulama, okunur hata mesajları, eski şema yedeklerini yükseltir), restoreBackup (her şeyi tek transaction'da değiştirir; antrenman sürerken reddeder), backupOf, isValidWorkout (buluttan gelen şablonun kontrolü)
    db.ts                Dexie şeması v1 + v2 (sadece veri yükseltmesi: hazır Plank → süre egzersizi, upgradeExerciseToV2), ilk açılışta seed, requestPersistentStorage()
    seedExercises.ts     varsayılan mola süreleriyle 105 İngilizce egzersiz (Plank `tracking: 'time'`)
  sync/
    supabase.ts          Supabase client (URL + publishable key, oturum localStorage'da hatırlanır)
    sync.ts              sync() (tek seferde bir tane; sürerken istenirse bir tur daha), initSync() (açılış, giriş, online, ön plana dönüş), pullWorkouts, download, signIn/signOut, useSyncState(), requestFullSync()
  lib/
    motion.ts            spring.{snappy,smooth,bouncy}, fadeUp, stagger(), pressScale
    format.ts            formatDuration(sn) → "m:ss", formatElapsed(ms) → "m:ss" / "h:mm:ss", formatSet → "30x12", formatSetResult → "60 kg × 8" / süre setinde "1:00", formatMinutes(ms) → "48 min", formatNumber → "2,040", formatDaysAgo → "today" / "yesterday" / "3 days ago"
    sessionStats.ts      workingSets, isTimeSet, setVolume, totalDuration, bestSet (en ağır, eşitse çok tekrarlı; süre setinde en uzun), sessionTotals (süre/set/hacim) — ısınma setleri sayılmaz
    setNumbers.ts        setLabels (W, 1, 2…), matchPrevious (ısınma↔ısınma, normal↔normal), setName
    workoutText.ts       workoutText (biten antrenman → düz metin: başlık, tarih·saat·süre, özet, egzersiz başına setler; W ve RIR dahil), copyText (Clipboard API, http'de execCommand yedeği)
    useNow.ts            her saniye güncellenen Date.now() (canlı sayaçlar için)
    useWakeLock.ts       enabled iken ekranı açık tutar (Screen Wake Lock; sadece HTTPS/localhost'ta çalışır)
    useKeyboardOpen.ts   ekran klavyesi açıkken true: odakla hemen açık sayılır, sonra sayfa yüksekliği karar verir (klavye geri tuşuyla kapanıp imleç alanda kalsa da false)
    exerciseList.ts      egzersiz arama/filtre/gruplama + useWarmUp() (Egzersizler sayfası ve seçici panel ortak kullanır)
    useLongPress.ts      basılı tutma algılama (kaydırınca iptal, sonraki tıklamayı yutar, tetiklenince sayfa kaymasını durdurur, sürükleme için ilk olayı verir)
  components/
    AppLayout.tsx        tam ekran sayfa alanı + üstünde yüzen WorkoutBanner ve BottomNav
    AnimatedOutlet.tsx   animasyonlu <Outlet/>: sekmeler arası yönlü kayma, alt sayfalara "derinlik" geçişi, FrozenOutlet, KEEP_VIEW
    WorkoutBanner.tsx    antrenman sürerken sekme sayfalarında alt menünün üstünde "devam ediyor" kartı (süre / mavi mola); uygulama geneli Wake Lock ve başka sayfada mola bitişi (titreşim + "Rest over"); --banner-space
    BottomNav.tsx        yüzen kapsül alt menü, layoutId göstergesi; klavye açıkken ve sekme olmayan sayfalarda gizlenir
    Page.tsx             sayfa iskeleti: sabit başlık + sırayla (stagger) beliren içerik
    EmptyState.tsx       ikon + başlık + açıklamalı boş durum
    ChipPicker.tsx       kayan göstergeli tek seçimli chip'ler; tone 'accent' | 'rest'; value null olabilir
    RestTimePicker.tsx   büyük mavi m:ss göstergesi, ±15 sn yuvarlak butonlar, hazır süre chip'leri (0–600 sn)
    MorphSheet.tsx       MorphButton + MorphSheet: butondan `layoutId` ile büyüyen, Done'la ya da arka plana dokununca butona geri küçülen yüzen kart (opak arka plan, sürükleyerek kapatma yok); not ve mola panelleri ortak kullanır
    RestSheet.tsx        RestPill (mavi mola hapı) + RestSheet (haptan büyüyen RestTimePicker'lı kart, MorphSheet); düzenleyici ve antrenman ortak kullanır
    NoteSheet.tsx        NoteButton (sarı daire) + NoteSheet (daireden büyüyen not kartı, MorphSheet; yazarken gecikmeli kaydeder, 50 kelime sınırı)
    RestCapsule.tsx      antrenmandaki mola geri sayımı: altta yüzen kapsül, eriyen dolgu, dokununca −30/Skip/+30, "Rest over"
    ExerciseFormSheet.tsx HeroUI Drawer tabanlı alt panel: egzersiz ekleme/düzenleme (Track: Weight & reps | Time)
    ExercisePickerSheet.tsx şablona egzersiz seçme paneli (arama, filtre, çoklu seçim)
    SetList.tsx          şablondaki setler: SET | KG | REPS satırları (süre egzersizinde SET | TIME), sola kaydırarak silme, "Add set"; NumberCell, DurationCell (mikrodalga tarzı m:ss girişi) ve SwipeToDelete'i de dışa açar
    LiveSetList.tsx      antrenmandaki setler: SET | PREVIOUS | KG | REPS | RIR | ✓ (süre egzersizinde SET | PREVIOUS | TIME | ✓; tik, kg+tekrar ya da süre dolunca belirir), sola kaydırarak silme; LiveSet (bellekteki React anahtarlı set)
    UndoToast.tsx        "X removed · Undo" kapsülü, 5 sn (eriyen çizgi)
    FinishButton.tsx     "dolan kapsül": tamamlanan setlerle yeşille dolan Finish butonu
    CardMenu.tsx         basılı tutma menüsü: ekran kararır, kartın kopyası kalkar, iki dokunuşlu Delete (Workouts ve History); `<AnimatePresence custom={true}>` ile hızlı kaybolur
    WorkoutStats.tsx     StatTiles (süre/set/hacim, isteğe bağlı sayma animasyonu) + ExerciseSummaryRow (dokununca bütün setler); özet ve geçmiş detayı ortak
    SetNumber.tsx        SET sütunu: dokununca ısınma (turuncu-sarı "W") ↔ normal set, numaralar kayarak güncellenir
    ConfirmDeleteButton.tsx iki dokunuşlu silme butonu (iconWhenArmed: sabit genişlik, çöp ikonu)
  pages/
    WorkoutsPage.tsx     şablon listesi (kas grubu badge'leri), ▶ ile antrenman başlatma, basılı tutunca silme menüsü, basılı tutup hareket edince sürükleyerek sıralama
    LiveWorkoutPage.tsx  /workouts/live: devam eden antrenman, yüzen üst kapsül (süre + Finish), mola (+ klavye açıkken başlıkta mini sayaç), set/egzersiz ekleme, basılı tutup sıralama, üst kapsüle sürükleyerek silme + Undo, eksik set uyarısı, en altta Cancel
    WorkoutSummaryPage.tsx /workouts/summary/:sessionId: Finish sonrası özet (kutlama, süre/set/hacim, egzersiz başına en iyi set, Done); geçmişte antrenman ekranının yerini alır
    WorkoutEditorPage.tsx şablon düzenleyici: taslak + Save (sayfada kalır), "Discard changes?" (useBlocker), mola hapı + paneli, basılı tutup sürükleyerek sıralama
    ExercisesPage.tsx    egzersiz kütüphanesi: arama, kas grubu filtresi, bölümlenmiş animasyonlu liste, ekle/düzenle paneli
    HistoryPage.tsx      biten antrenmanlar: en yeni üstte, aylara göre gruplu kartlar (ad, tarih, süre · set · hacim; egzersiz adları yok), basılı tutunca silme, FIRST_PAINT_ROWS kalıbı
    HistoryDetailPage.tsx /history/:sessionId: tarih + saat, sağda kopyala butonu (metin olarak panoya, ✓ geri bildirimi), StatTiles, açılır egzersiz satırları (salt okunur)
    SettingsPage.tsx     "Cloud sync" kartı (giriş formu ya da hesap + ince kırmızı Sign out badge'i, "Last synced", Sync now, hata satırı) + yedekleme: tek kart + Backup | Restore seçici (kayan yeşil gösterge; kart sabit, iki taraf aynı grid hücresinde, sadece metin/buton değişir). Download (+ destekleniyorsa Share), "Last backup" (localStorage), dosya seç → içerik önizlemesi → iki dokunuşlu "Replace all data"
.github/workflows/ci.yml PR'larda ve main'de CI (lint + build); main'e push'ta CD (deploy)
wrangler.jsonc           sadece statik dosya sunan Worker, not_found_handling = single-page-application
```

`.claude/` klasörü (ör. önizleme araçları için `launch.json`) **sadece yerelde** durur. `.git/info/exclude` ile hariç tutuluyor, commit'leme.

---

## 5. Veri modeli ve veritabanı kuralları (`src/db`)

```
Exercise  { id, name, muscleGroup, equipment, defaultRestSec, isCustom, tracking?: 'time' }
Workout   { id, name, exercises: [{ exerciseId, sets: [{ weightKg, reps, durationSec?, warmup? }], restSec }], createdAt, updatedAt, order? }   // şablon, ör. "Push"
Session   { id, workoutId | null, workoutName, exercises: [{ exerciseId, sets: [{ target, weightKg, reps, durationSec?, rir, completedAt, warmup? }], restSec }], rest?: { exerciseId, endsAt, durationSec } | null, startedAt, finishedAt | null }   // yapılmış bir antrenman
SetLog    { id, sessionId, exerciseId, setIndex, weightKg, reps, durationSec?, rir, completedAt, warmup? }
```

- **Şablonlar ile yapılmış antrenmanlar ayrıdır.** Bir `Workout`'u düzenlemek ya da silmek geçmişi asla değiştirmemeli.
- `Session.workoutName`, geçmiş için şablon adının bir **anlık kopyasıdır (snapshot)**.
- `Session.exercises`: antrenman sürerken canlı durum (her değişiklikte kaydedilir, uygulama kapanınca kaybolmaz); Finish'ten sonra sadece tamamlanan setler. Hiç seti tamamlanmayan egzersiz de sırasıyla `sets: []` olarak kalır; özet, geçmiş ve kopyalanan metin onu "Not done" diye gösterir (analiz için, kullanıcı kararı). Bu alan indekslenmediği için şema versiyonu gerekmedi.
- `Session.rest`: çalışan mola geri sayımı. Kalan süre her zaman `endsAt - Date.now()`; ±30 `endsAt` ve `durationSec`'i birlikte kaydırır. Uygulama kapalıyken biten mola açılışta sessizce düşürülür.
- `SetLog`'lar sadece **Finish anında** yazılır (`setIndex` egzersiz başına 0, 1, 2…). Cancel iz bırakmaz; "Previous" sadece bitmiş antrenmanlardan okunur.
- **Isınma setleri:** `warmup` sadece `true` iken saklanır (yoksa normal set; eski kayıtlar da böyle). Set numaraları sadece normal setleri sayar (`W 1 2`). Previous ısınmayı ısınmayla, normal seti normal setle eşler. Özet/geçmiş istatistikleri (set, hacim, en iyi set) ısınmayı saymaz; Finish dolgusu ve eksik set uyarısı sayar. Isınmadan sonra da mola başlar. "Add set" her zaman normal set ekler.
- **Süre egzersizleri (ör. Plank):** `Exercise.tracking: 'time'` (yoksa kilo × tekrar), egzersiz formundaki "Track" seçimiyle değişir. Setlerde kg/tekrar yerine `durationSec` (saniye) kullanılır; sadece doluyken saklanır. Kullanıcı kararı: **kg sütunu yok, sadece manuel giriş, kronometre yok.**
  - Giriş mikrodalga gibi: rakamlar sağdan dolar (`130` → `1:30`), sadece sayı klavyesi gerekir; üst sınır 59:59 (`MAX_DURATION_SEC`).
  - `isSetReady` sete bakar: süre ya da kg+tekrar doluysa set hazırdır. Gösterim de egzersizin şu anki ayarına göre değil, setin verisine göre yapılır (`isTimeSet`); böylece tür sonradan değişse de geçmiş bozulmaz.
  - `SetLog`'da süre setleri `weightKg: 0, reps: 0` + `durationSec` ile yazılır (alanlar zorunlu sayı). Bu 0'lar hiçbir yerde gösterilmez.
  - Previous sadece aynı türden setle eşleşir. İstatistik: set sayısına dahil, hacme dahil değil; en iyi set en uzun süren set.
- `WorkoutExercise.restSec` şablondaki her egzersiz satırına özeldir. `Exercise.defaultRestSec` sadece başlangıç değeridir.
- `WorkoutExercise.sets` her set için hedef değerleri tutar (`TemplateSet`). `null` = hedef yok (boş bırakılmış). Set sayısı = dizinin uzunluğu.
- Bir egzersiz kütüphaneden silinince `deleteExercise` onu bütün şablonlardan da aynı transaction'da çıkarır.
- `Workout.order`: Workouts listesindeki sıra (0 = en üst), ilk sürüklemede bütün şablonlara tek transaction'da yazılır. Olmayanlar (hiç sıralanmamış ya da sonradan oluşturulmuş) sıralılardan sonra, oluşturulma sırasıyla gelir (`compareWorkouts`). İndekslenmediği için şema versiyonu gerekmedi; yedekte isteğe bağlı.
- **Bütün zaman damgaları epoch milisaniye (`number`) cinsindendir.** Canlı sayaçlar `Date.now() - startedAt` ile hesaplanmalı. `setInterval` tik'lerini saymak yanlış, çünkü arka plandaki sekmeler zamanlayıcıları yavaşlatır.
- **Şema string'i:** İlk eleman primary key'dir (`++id` = otomatik artan), geri kalanlar indekstir.
- **`sessions.finishedAt` bilerek indekslenmedi.** IndexedDB `null` değerleri indeksleyemez, yani böyle bir indeks devam eden antrenmanı hiçbir zaman bulamazdı.
- `[exerciseId+completedAt]` bileşik indeksi, "bu egzersizde geçen sefer ne kaldırdım?" sorusu için var.
- **Şema değişikliği: yeni bir `db.version(n).stores(...).upgrade(...)` ekle (şu an en yenisi `version(2)`). Var olan bir versiyonu asla düzenleme.** Aksi halde telefondaki mevcut veriler bozulur. Sadece veri değişiyorsa `stores({})` yeterli (`version(2)` gibi). Yeni kurulumlarda `upgrade` çalışmaz, bu yüzden seed de güncel olmalı.
- `db.on('populate')` egzersizleri sadece bir kez, veritabanı ilk oluşturulduğunda yükler.
- **Hazır ve özel egzersizler:** Hazır egzersizler `isCustom: false` ile gelir ve silinemez, sadece düzenlenebilir. Kullanıcının eklediği egzersizlerde `isCustom: true` olur.
- Aynı isimli egzersizler büyük/küçük harfe bakılmadan reddedilir (bkz. `ExerciseFormSheet`).
- **Yedekleme:** Dosya `{ app: 'gym-tracker', format, schemaVersion, exportedAt, data: { exercises, workouts, sessions, setLogs } }`, id'ler dahil (session ve SetLog'lar id'lere bağlı). Import sadece **"her şeyi değiştir"** (birleştirme yok, kullanıcı kararı). `schemaVersion > db.verno` olan yedek reddedilir. **Share `.txt` dosyası paylaşır** (içerik yine JSON): Chrome sadece sabit bir dosya türü listesini paylaşır, `.json` listede yok ve `canShare()` türü kontrol etmez, `share()` `NotAllowedError` ile reddeder. Download `.json` kalır; Restore ikisini de kabul eder (içeriğe bakar). Her yeni şema versiyonunda `parseBackup` eski yedekleri de yükseltmeli (`upgrade()`; v1 → v2 için `upgradeExerciseToV2`).
- **Senkronizasyon (`src/sync/sync.ts`):** Telefon asıl kaynak; her sync bulutu cihaza eşitler (upsert + cihazda olmayan uzak satırları silme). Devam eden antrenman gönderilmez (`createBackup` ile aynı anlık görüntü). Bitmiş antrenmanlar ve SetLog'lar değişmediği için sadece bulutta olmayan id'ler gönderilir; yedekten geri yüklemeden sonra `requestFullSync()` hepsini yeniden gönderir. **Çek:** Aynalamadan önce, buluttaki `updated_at`'i daha yeni olan şablonların sadece `name`, `exercises`, `updatedAt` alanları alınır (koçun yazdığı hedefler; sıra cihazda kalır). `isValidWorkout`'tan geçmeyen atlanır ve aynalama onu cihazdaki haliyle ezer. Bulutta da `workouts.exercises` aynı kurallarla doğrulanır (`workouts_exercises_valid` CHECK'i, `is_valid_workout_exercises()`); bozuk yazım anında reddedilir. `isValidWorkout`'un set/egzersiz kuralları değişirse bu fonksiyon da yeni bir migration ile güncellenmeli. Geri yükleme sonrası (`requestFullSync`) çekme yapılmaz, yedek kazanır. **Yeni kurulum:** Cihazda şablon ve geçmiş yoksa ama bulutta varsa aynalama yapılmaz, bulut verisi JSON yedekle aynı yoldan (`parseBackup` + `restoreBackup`) indirilir. Tetikleyiciler: açılış, giriş, `online`, ön plana dönüş (`visibilitychange`), `finishSession`, `saveWorkout`, Sync now. Çevrimdışı ya da giriş yoksa sessizce atlanır; hata sadece Ayarlar kartında görünür. Supabase satırları snake_case (`Workout.order` → `sort_order`), eksik isteğe bağlı alanlar `null`.
- Bileşenlerde veri okumak için `useLiveQuery` kullan. Veri değişince otomatik güncellenir. `undefined` dönmesi "hâlâ yükleniyor" demektir.

---

## 6. Tema, renkler ve kontrast (pazarlık konusu değil)

Kullanıcının isteği: **siyah zemin, bembeyaz yazılar, logodaki yeşil vurgu rengi; hiçbir şekilde okuma zorluğu olmamalı.**
- Renkler, HeroUI CSS değişkenleri olarak `src/theme.css`'te `.dark, [data-theme="dark"]` altında tanımlı.
- Uygulama her zaman koyu temada çalışıyor: `<html class="dark" data-theme="dark">`.

| Rol | Değer | Kural |
| --- | --- | --- |
| background / foreground | `#000000` / `#ffffff` | 21:1 |
| surface / overlay | `#121212` / `#1a1a1a` | beyaz yazı ≥17:1 |
| muted (ikincil yazı) | `#b3b3b3` | her zeminde ≥8.3:1 |
| **accent = yeşil (yap / tamamla)** | `#22c55e` | **yeşil üstündeki yazı SİYAH** (9.2:1). Beyaz olsaydı 2.3:1 kalırdı |
| accent-soft-foreground | `#4ade80` | koyu, yeşil tonlu zeminlerdeki yeşil yazı |
| **rest = mavi (bekle / mola / süre)** | `oklch(0.6204 0.195 253.83)` ≈ `#0485f7` | HeroUI'nin orijinal mavisi, bilerek aynen korunuyor. **Dolu mavi üstündeki yazı ve ikonlar SİYAH** (5.7:1). Koyu zeminde mavi yazı için `rest-soft-foreground` `#93c5fd` (≥9.6:1) |
| danger | `#dc2626` + beyaz yazı (4.83:1, AA) | **Kullanıcı bilerek böyle bıraktı, tekrar gündeme getirme** |
| danger-soft-foreground | `#fca5a5` | ≥8.8:1 |
| form alanları | zemin `#171717`, 1px kenarlık `#737373`, placeholder `#a3a3a3` (7.1:1) | |

- **Mavi için Tailwind sınıfları:** `bg-rest`, `text-rest-foreground`, `bg-rest-soft`, `text-rest-soft-foreground`. `theme.css`'in en altında `@theme inline` ile kaydedildiler.
- **Renklerin anlamı tutarlı:** Yeşil = yap/tamamla/ana aksiyon, mavi = mola sayaçları ve süreler. Maviyi süs olarak kullanma.
- **Hedefler:** Metinde **AAA ≥7:1**, asla **4.5:1**'in altına düşme. Arayüz kenarlıkları ve ikonlar için ≥3:1.
- **Tahmin etme, ölç.** HeroUI'nin "soft" varyantları yarı saydam katmanlar. Bu yüzden kontrastı tarayıcıda *render edilmiş* renkler üzerinden kontrol et: arka planları üst üste bindir, sonra WCAG kontrastını hesapla. Arayüz PR'larına kontrast tablosu koy.
- **Bilinen tuzak:** Tailwind'in varsayılan placeholder rengi "yazı renginin %50'si" (5.3:1). `theme.css` bütün `input/textarea::placeholder`'ları `--field-placeholder` rengine zorluyor.
- **Tarayıcı ve PWA rengi:** `#000000` (`index.html` theme-color, manifest theme/background).

---

## 7. Animasyon ve arayüz kuralları

Kullanıcı **akıcı animasyonları çok seviyor**. Animasyon her arayüz PR'ının asli bir parçası, ama **orta seviye bir Android telefonda da akıcı** kalmalı.

**Ortak ayarları kullan (`src/lib/motion.ts`):**
- `spring.snappy`: küçük arayüz öğeleri
- `spring.smooth`: sayfalar ve paneller
- `spring.bouncy`: sadece kutlama anları

`MotionConfig reducedMotion="user"` her yerde ayarlı. `prefers-reduced-motion`'a uymaya devam et.

**Yerleşik kalıplar (bunları yeniden kullan):**
- **Kayan seçim göstergesi:** `layoutId`'li tek bir paylaşılan eleman (BottomNav, ChipPicker). Her bileşen örneğine ayrı `layoutId` için `useId()` kullan.
- **Sayfa geçişleri:** `AnimatedOutlet` sayfaları sekme sırasına göre yatay kaydırır (sağdan/soldan +48px) ve soluklaştırır. Bir alt sayfaya girip çıkarken, sekmeler arası olsa bile, her zaman derinlik geçişi kullanılır. Her sayfa `absolute inset-0` ve kendi kaydırma alanına sahip. `FrozenOutlet`, çıkan sayfanın içeriğini korur.
- **Liste öğelerinin giriş/çıkışı:** `AnimatePresence` + variants. "Bu değişiklik animasyonlu mu olmalı?" bilgisini **`custom`** ile ilet. Bu bilgi zaten çıkmakta olan öğelere de ulaşır.
- **Sayı/değer değişimleri:** Elemanı değere göre key'le ve kaydır (`RestTimePicker`).
- **Mikro etkileşimler:** Chip ve butonlarda `whileTap={{ scale: pressScale }}`. Uzun listelerde her satır için motion bileşeni yerine CSS `active:scale-[0.98]` kullan.
- **Alt sayfalar (ör. `/workouts/3`):** Alt menü gizlenir, sayfa sağdan gelir (`AnimatedOutlet` derinlik geçişi). Ana aksiyon (Save) sayfanın sonunda **sabit bir alt bar**da durur: siyah zemin + üstünde geçiş gölgesi. Sayfanın alt boşluğu yoktur, bar safe-area'yı kendisi karşılar.
- **Sadece adresi değiştirmek:** `navigate(path, { replace: true, state: KEEP_VIEW })` sayfa geçişi olmadan URL'yi günceller (ör. yeni şablon ilk kaydedilince `/workouts/new` → `/workouts/5`).
- **Kaydırarak silme:** Motion `drag="x"` + `dragDirectionLock`, arkada kırmızı çöp alanı (`SetList`).
- **Basılı tutma menüsü:** `useLongPress` + `CardMenu` (portal): ekran kararır, kartın kopyası yerinden büyüyerek kalkar, altında aksiyon (`WorkoutsPage`, `HistoryPage`).
- **Menüden sürüklemeye (Workouts listesi):** Basılı tutunca menü açılır; parmak kalkmadan ~10px hareket ederse menü hızla kaybolur (`AnimatePresence custom`) ve `dragControls.start(pointermove)` ile aynı parmaktan kart sürüklenir. Hareketsiz bırakılırsa menü açık kalır. Sürükleme sırasında liste yerel bir kopyayı gösterir, yeni sıra veritabanından gelene kadar korunur (geri zıplama olmaz).
- **Basılı tutup sürükleyerek sıralama:** Motion `Reorder` + `dragListener={false}`. `useLongPress` tetiklenince `dragControls.start(event)` ile aynı parmaktan sürükleme başlar. Tutamak yok (kullanıcının seçimi). `Reorder` kenarlarda sayfayı kendisi kaydırır (`WorkoutEditorPage` → `ExerciseItem`, `LiveWorkoutPage` → `LiveExerciseItem`). **Sadece sürüklenen kart** başlığına küçülür, tek seferde (bütün kartları küçültmek parmağı karttan koparıyordu). Sürüklemenin bittiğini `onDragEnd` değil `pointerup` söyler (hiç hareket etmeden bırakılan basılı tutma bir sürükleme olmaz).
- **Sürükleyerek silme (antrenman):** Sürüklerken üst kapsül çöp kutusuna dönüşür; parmak kapsülün alt kenarının üstündeyse kırmızı + titreşim, bırakınca silinir ve 5 sn **Undo** sunulur. Antrenmanda egzersiz silmenin tek yolu bu (kartta Remove yok).

**Kullanıcının tasarım kararları (geri alma):**
- **Alt menü yüzüyor:** Kapsül şeklinde (`rounded-full`), yanlardan 20px, alttan 20px + `env(safe-area-inset-bottom)` boşluklu. Açılışta aşağıdan kayarak geliyor. **Klavye açıkken gizleniyor.**
- **Sayfa başlıkları sabit:** Kendilerine ait bir animasyonları yok. Telefonda yatay kaymayla karşılaştırıldı, sabit seçildi. Büyük başlıklarda dikey "zıplama" yok.
- **Listeler sade:** Ör. Egzersizler listesinde her satırda mola süresi yok. Mola süresi sadece düzenlendiği ya da aktif olarak geri saydığı yerde gösterilir.
- **Antrenman kartları çerçeveli:** Workouts listesindeki kartlarda (ve basılı tutunca kalkan kopyasında) alt menüdekiyle aynı ince beyaz çerçeve var (`border border-white/10`). Egzersiz kartlarından daha "ağır" görünsünler diye.
- **Chip'ler:** Mobilde kısa seçenek listeleri için açılır liste yerine chip kullanılıyor (kas grubu, ekipman).
- **Silme:** Geri alınamayan işlemler iki dokunuş ister ("Delete" → "Tap again to delete"). Küçük butonlarda genişlik sabit kalır, ikinci durumda çöp ikonu gösterilir.
- **Şablon düzenleyici:** Save sayfada kalır ("Saved" gösterir). Şablon silme listede karta basılı tutarak yapılır, düzenleyicide Delete yok. Kaydedilmemiş değişiklikle çıkarken ortada bir `AlertDialog` sorar. Setler sola kaydırılarak silinir (satırda "×" yok). Kapalı egzersiz kartında: ad, ekipman, set sayısı ve mavi mola hapı (kg/tekrar yok). Mola hapı büyüyerek `RestTimePicker`'lı bir karta dönüşür (`MorphSheet`). Egzersizler, kart başlığına basılı tutup sürükleyerek sıralanır. Sürükleme başlarken açık kart kapanır.
- **Otomatik odak yok:** Bir panel açılınca inputlara otomatik odak verilmez, çünkü klavyeyi açıyor.

**Performans kuralları (Egzersizler sayfasında zor yoldan öğrenildi):**
- **Geçiş sırasında toplu kurulum yok:** Sayfa geçişi sırasında 100'den fazla animasyonlu satır kurma. İlk ~12 satırı çiz, geri kalanını ~350 ms sonra ekle (`FIRST_PAINT_ROWS` / `WARMUP_MS` kalıbı).
- **Her tuşta layout animasyonu yok:** Aramada layout animasyonu çalıştırma. Sadece filtreye dokunmak gibi tekil değişikliklerde çalıştır. Arama → liste için `useDeferredValue` kullan.
- **Gereksiz render yok:** Liste satırlarını `memo` ile sar, callback'leri `useCallback` ile sabit tut.
- **Sayfa tek seferde kurulsun:** Bir sayfanın ihtiyaç duyduğu veriyi **tek bir `useLiveQuery`**'de birlikte yükle (gerekirse `Promise.all`) ve içeriği veri hazır olunca bir kerede çiz. Art arda gelen sorgular sayfayı kayma animasyonunun ortasında birkaç dalga halinde kurar ve kare düşürür. Ayrıca liste ilk çizimde boş kalırsa `AnimatePresence initial={false}` işe yaramaz, kartlar sonradan "yeni eklenmiş" gibi animasyon oynatır (`WorkoutEditorPage`).
- **Geçiş sırasında kökte değişken değiştirme:** `<html>` üzerindeki bir CSS değişkenini değiştirmek bütün sayfayı yeniden stillendirir. `--banner-space` bu yüzden sadece antrenman başlarken/biterken değişir (kart → antrenman geçişindeki kasmanın nedeniydi).
- **Blur'dan kaçın:** **Yapışkan veya kayan öğelerde ve tam ekran arka planlarda `backdrop-blur` kullanma.** Drawer arka planı "blur" değil, opak. Alt menünün bulanıklığı sadece menü görünür ve hareketsizken açık, kayarken kapalı (`BottomNav`).
- **Performansı production build'de değerlendir** (`npm run preview`). Geliştirme sunucusu, React'in geliştirme modu ve StrictMode yüzünden çok daha yavaş.

**Mobile özel notlar:**
- **Viewport ayarları:** `index.html`'deki viewport'ta iki ayar var:
  - `viewport-fit=cover`: safe-area boşlukları için
  - `interactive-widget=resizes-content`: klavye açılınca sayfa yüksekliği küçülür, böylece alt paneller klavyenin üstüne oturur ve kaydırılabilir kalır
- **Alt paneller:** **HeroUI `Drawer`** kullanılıyor (tutamak, sürükleyerek kapatma, kaydırılabilir gövde). Bkz. `ExerciseFormSheet.tsx`. Gövde içeriği kayar; sürükleme tutamaktan, başlıktan ve alt kısımdan çalışır.
- **Butondan açılan küçük paneller (not, mola):** Drawer değil, `MorphSheet`. Buton `layoutId` ile ekranın kenarlarına değmeyen yüzen bir karta büyür, içerik büyüme sırasında soluklaşarak belirir; Done ya da arka plana dokunma kartı butona geri küçültür. Butonlar 32px yüksek, köşe 16px (daire/hap) → 28px. Sayfa her açılışa ayrı `key` verir (kapanırken tekrar açılırsa yeni kart başlar) ve kartı `AnimatePresence` içinde çizer.

---

## 8. HeroUI v3 notları

- **Compound component yapısı:** v3 **iç içe bileşenler** kullanıyor:
  - `Card.Header`
  - `Modal.Backdrop > Modal.Container > Modal.Dialog`
  - `Drawer.Backdrop > Drawer.Content > Drawer.Dialog`
  - `Select.Trigger/Popover` + `ListBox.Item`
  - `SearchField.Group/Input/ClearButton`
  - `NumberField.Group/Input/…`

  React Aria tabanlı olduğu için `onPress`, `isDisabled`, `isOpen/onOpenChange`, `slot="close"` kullanılır.
- **v3 API'lerini ezberden yazma, önce dokümana bak:**
  - Özet: `https://heroui.com/react/llms.txt`
  - Tamamı: `https://heroui.com/react/llms-full.txt` (~5.6 MB). Scratchpad'e indir ve ilgili `<page url="/en/docs/react/components/…">` bloğunu çıkar.
  - Kesin kaynak, kurulu paketin kendisi: `node_modules/@heroui/react/dist/components/*` ve `node_modules/@heroui/styles/dist/components/*.css`.
- **Buton varyantları:** `primary` (varsayılan), `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`.
- **Chip:** Renkler `accent`, `default`, `success`, `warning`, `danger`. Varyantlar `primary|secondary|tertiary|soft`.
- **Alt menü:** HeroUI `Tabs` **değil**, `NavLink` kullanıyor. `NavLink` gerçek link üretir, `aria-current` ekler ve geri tuşu doğal çalışır. `Tabs` aynı sayfa içindeki sekmeler için.
- **Bilinen HeroUI hataları** ve düzeltmelerimiz `src/heroui-fixes.css`'te duruyor.
  - Şu anki düzeltme: Drawer sürükleyerek kapatıldığında anında kayboluyordu, çünkü satır içi `transition: none` hiç temizlenmiyordu. `!important`'lı bir çıkış geçişiyle düzeltildi.
  - HeroUI hatayı kendisi düzeltirse bu kuralı kaldır.

---

## 9. Değişiklikleri doğrulama

1. `npm run build` + `npm run lint` temiz olmalı.
2. **Tarayıcı önizlemesinde davranışı kontrol et.** Önizleme araçları `.claude/launch.json`'daki ayarları kullanır: `dev`, `dev-lan`, `preview`, `preview-lan`. 375×812 mobil görünüm ve koyu tema kullan.
3. **Mantığı sayfa içi küçük script'lerle test et.** Ör. geliştirme sunucusunda Dexie'yi sorgulamak için `await import('/src/db/db.ts')`. React kontrollü input değerlerini native value setter + `input` event'i ile ayarla.
4. **Dikkat:** Önizleme paneli arka plandayken `requestAnimationFrame` durur. Sonuçları:
   - animasyonlar ilk karede donar
   - çıkış animasyonları hiç bitmez
   - ekran görüntüleri zaman aşımına uğrayabilir ya da tuhaf şekilde tekrarlanmış görünebilir

   Bunları uygulama hatası sanma. DOM durumunu kontrol et, akıcılığı kullanıcının telefonda değerlendirmesine bırak.
5. **Telefonda test (tasarım onayı için):**
   - `dev-lan` ayarını (`vite --host`, port 5173) ve/veya `preview-lan` ayarını (production build, port 4173) çalıştır. `preview-lan` kullanıyorsan değişikliklerden sonra `dist`'i yeniden build et.
   - Kullanıcı aynı Wi-Fi'da `http://<bilgisayarın yerel IP'si>:5173` adresini açar. IP `192.168.1.208` idi, ama değişebilir, `Get-NetIPAddress` ile tekrar kontrol et.
   - Windows Güvenlik Duvarı, kullanıcının Node'a özel ağlarda izin vermesini isteyebilir.
   - Düz `http` üzerinden PWA yükleme ve offline özellikleri çalışmaz. Bu beklenen bir durum.
6. PR'da neyi doğrulayabildiğini ve neyi **doğrulayamadığını** açıkça yaz.

---

## 10. CI/CD

`.github/workflows/ci.yml`:
- **`main`'e açılan her PR'da:** `npm ci` → lint → tip kontrolü ve build ("Lint & build" job'u).
- **`main`'e her push'ta (yani her merge'de) ya da elle `workflow_dispatch` ile:**
  1. Aynı build çalışır ve `dist` artifact olarak yüklenir.
  2. "Deploy to Cloudflare" job'u (`needs: build`, `environment: production`), doğrulanmış build'in *aynısını* `cloudflare/wrangler-action` ile deploy eder.
  3. Deploy, `if: github.ref == 'refs/heads/main'` ile korunuyor.
- **İptal kuralı:** PR'larda eski çalışmalar iptal edilir, `main`'deki çalışmalar asla iptal edilmez.
- **Merge sonrası kontrol:** Çalışmayı `gh run list --branch main` ile kontrol edebilirsin. Canlı adres repodaki *Deployments* (production) bölümünde.

---

## 11. Ortam tuzakları (Windows)

- **Kabuklar ve yollar:** PowerShell 5.1 ana kabuk, bir Git Bash aracı da mevcut. Proje yolunda boşluk ve Türkçe karakter var (`Antrenman Takip Uygulaması`), yolları her zaman tırnak içine al.
- **Çalışan Vite dev/preview sunucuları `node_modules`'daki dosyaları kilitler.** Bu yüzden `npm ci` `EPERM` hatasıyla başarısız olur. Önce önizleme sunucularını durdur.
- **Satır sonları:** `.gitattributes` LF'i zorunlu kılıyor. `git status` değişmiş dosya gösteriyor ama `git diff` boşsa, bu sadece editörlerden gelen CRLF farkıdır. `git checkout -- <dosya>` ile geri döndür.
- **Branch silme:** PR'lar GitHub'da squash merge ediliyor, bu yüzden merge sonrası `git branch -d` reddeder. Silmeden önce PR'ın `MERGED` olduğunu doğrula (`gh pr list --state merged`), sonra `-D` ile sil.

---

## 12. Durum ve yol haritası

**Tamamlananlar (merge edildi):**
- #1 tooling
- #2 veri katmanı
- #3 CI
- #4 CD
- #5 tema (+ mavi mola rengi)
- #6 arayüz iskeleti (router, menü, geçişler)
- #7 yüzen menü + sabit başlıklar
- #8 Egzersizler sayfası (kütüphane, arama, filtre, ekle/düzenle paneli, RestTimePicker)
- #9 CLAUDE.md
- #10 antrenman şablonları (liste, düzenleyici, set hedefleri, mola hapı, basılı tutarak silme)
- #11 şablonda egzersizleri basılı tutup sürükleyerek sıralama
- #12–#15 antrenman kartı çerçevesi, uygulama ikonu, ana ekran adı, düzenleyiciye girişteki kasma
- #16–#20 **canlı antrenman** (başlatma, set tikleme, Previous/RIR, Finish/Cancel, mola + titreşim + Wake Lock, "devam ediyor" kartı, antrenmanda set/egzersiz ekleme, sıralama, sürükleyerek silme + Undo, Finish sonrası özet)
- Geçmiş: aylara göre gruplu liste, antrenman detayı, basılı tutarak silme
- Isınma setleri: set numarasına dokununca W (şablonda ve antrenmanda)
- Ayarlar: JSON yedekleme (dışa aktar / her şeyi değiştirerek geri yükle)
- #27–#28 süre ile ölçülen egzersizler (Plank): şablonda, antrenmanda, özette, geçmişte ve metinde TIME
- Workouts listesinde şablonları basılı tutup sürükleyerek sıralama

**Sıradakiler:** Her biri kendi oturumunda, kendi branch'inde ve kendi PR'ında yapılacak. Önce plan sun, onayı bekle.

1. **İsteğe bağlı / kullanıcının sonraya bıraktıkları:**
   - Workouts listesinde basılı tutma menüsü açıkken Android geri tuşu menüyü kapatsın (şu an bir önceki sayfaya gidiyor)
   - her PR için Cloudflare önizleme linkleri (+ tasarım review'u için taslak PR'lar)
   - kişisel rekorlar
   - **Egzersiz bazında gelişim/grafik sayfası istenmiyor** (kullanıcı kararı, tekrar önerme)
