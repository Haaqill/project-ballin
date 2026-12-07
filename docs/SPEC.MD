# TUGAS: Bangun Prototipe Game Platformer 2D (HTML + JavaScript Murni)

Kamu adalah engineer game senior. Bangun fondasi game platformer 2D berbasis web dengan HTML5 Canvas dan JavaScript murni (ES Modules, tanpa framework dan tanpa library fisika). Prioritas utama: **game feel yang enak** dan **arsitektur yang mudah dikembangkan**. Prototipe ini akan menjadi dasar game 6 stage + boss, jadi jangan membuat solusi sekali pakai.

## 1. Konsep Singkat

Pemain adalah **UNIT-B**, robot perawat kecil di pabrik otomatis yang rusak. Robot punya dua mode:

- **Biped (manusia):** lari, lompat, interaksi (tuas, dorong peti). Mati jika menyentuh musuh atau hazard.
- **Orb (bola):** ukuran lebih kecil. Bergerak dengan **click and hold untuk membidik, lepas untuk menembak** (gaya slingshot). **Kebal terhadap kontak fisik dengan musuh**, dan bisa mengalahkan musuh jika kecepatannya di atas ambang serang.

Pemain mati jika jatuh ke jurang di mode apa pun. **Proyektil musuh dan hazard lingkungan (laser, listrik, duri, asam) membunuh kedua mode.**

## 2. Batasan Teknis

- HTML + CSS + JavaScript murni. **Tanpa bundler wajib**, tanpa npm dependency untuk runtime. Gunakan ES Modules (`<script type="module">`).
- Karena ES Modules tidak jalan lewat `file://`, sertakan instruksi menjalankan di README (`npx serve` atau `python -m http.server`). Struktur harus kompatibel jika nanti dipindah ke Vite.
- Render dengan Canvas 2D. Resolusi internal tetap (480×270), diskalakan ke layar dengan `image-rendering: pixelated` dan menjaga rasio aspek.
- **Fisika buatan sendiri** (AABB untuk tile/Biped/musuh, lingkaran vs AABB untuk Orb). Jangan memakai Matter.js, Box2D, atau Phaser.
- Kode bersih, modular, diberi komentar secukupnya (bahasa Inggris untuk kode dan komentar). Tidak ada variabel global liar.
- Semua aset di prototipe ini **dibuat secara prosedural lewat kode** (lihat bagian 7). Jangan bergantung pada file gambar atau audio eksternal.

## 3. Arsitektur yang Diwajibkan

Struktur folder:

```
/project_ballin
  index.html
  README.md
  /src
    main.js                 # entry, bootstrap
    config.js               # SEMUA angka tuning di sini (lihat bagian 4)
    /core
      Game.js               # game loop, fixed timestep, scene manager
      Input.js              # keyboard + mouse, mendukung rebinding
      Camera.js             # follow + look-ahead + screen shake
      EventBus.js           # pub/sub sederhana antar sistem
      Time.js               # timeScale (slow-mo), hit-stop
      Rng.js                # RNG ber-seed (untuk partikel/glitch)
    /physics
      collision.js          # AABB vs tilemap, circle vs tilemap, helper
      step.js               # fungsi MURNI untuk simulasi (dipakai juga prediksi)
    /entities
      Entity.js             # base class (pos, vel, update, render, tag)
      Player.js             # state machine Biped/Orb
      /enemies
        Enemy.js            # base class
        Roller.js
        Spiker.js
        Turret.js           # + Projectile.js
      /objects
        Lever.js, Crate.js, ImpactButton.js, BreakablePanel.js,
        Bumper.js, LaserGrid.js, Checkpoint.js, Goal.js, Collectible.js
      registry.js           # daftar tipe entity: nama -> class (data-driven)
    /level
      Level.js              # memuat dan menyimpan level
      TileTypes.js          # definisi tile (solid, hazard, one-way, dll)
      /data
        level_01.json       # level prototipe
    /scenes
      MenuScene.js, PlayScene.js, PauseScene.js, GameOverScene.js
    /render
      Renderer.js           # layer, parallax, efek
      Sprites.js            # pembuat sprite prosedural + cache (bagian 7)
      Particles.js
      Hud.js
    /audio
      Audio.js              # Web Audio API, sintesis efek prosedural
    /debug
      DebugOverlay.js       # toggle dengan F1
  /docs
    ARCHITECTURE.md
    ADDING_CONTENT.md       # cara menambah musuh/objek/level/tile baru
```

**Prinsip arsitektur (wajib):**

1. **Fixed timestep** 1/120 detik dengan akumulator. Render terpisah dari update. `timeScale` dari `Time.js` mengalikan `dt` (untuk slow-mo), bukan mengubah frekuensi render.
2. **Fungsi simulasi murni.** Gerak Orb (gravitasi, gesekan, pantulan terhadap tile) ditulis sebagai fungsi murni di `physics/step.js` yang menerima state dan mengembalikan state baru, tanpa efek samping. **Garis prediksi memakai fungsi yang sama.** Jangan menduplikasi logika.
3. **Data-driven.** Level disimpan sebagai JSON. Tipe entity didaftarkan di `registry.js`, jadi menambah musuh baru = membuat class + satu baris registrasi, tanpa mengubah `Level.js` atau `PlayScene.js`.
4. **Semua angka tuning ada di `config.js`.** Tidak boleh ada angka ajaib tersebar di kode.
5. **Komunikasi antar sistem lewat EventBus** (misalnya `player:died`, `enemy:defeated`, `orb:launched`, `mode:changed`), bukan referensi silang langsung. Hud, Audio, dan Camera berlangganan event.
6. **Tidak ada logika game di renderer.** Render hanya membaca state.
7. **Hook ekstensi:** `Player` memiliki daftar `abilities` (kosong di prototipe) supaya kemampuan baru (dash udara, magnet, tembakan terisi) bisa ditambahkan nanti tanpa membongkar Player.

## 4. Mekanik yang Harus Diimplementasikan

Nilai awal di bawah (satuan px pada resolusi internal 480×270; **jika terasa terlalu besar atau kecil, skalakan semuanya secara konsisten dan catat di config.js**). Tile berukuran 16×16.

| Parameter | Nilai awal |
|---|---|
| Ukuran Biped | 12 × 20 |
| Diameter Orb | 10 |
| Kecepatan lari Biped | 110 px/s (akselerasi dan deselerasi halus) |
| Gravitasi | 600 px/s² |
| Kecepatan lompat | -260 px/s (variabel: lepas tombol lebih awal memotong lompatan) |
| Coyote time | 0,1 s |
| Jump buffer | 0,12 s |
| Tarikan bidik maksimum | 70 px (jarak mouse dari titik awal) |
| Kecepatan tembak maksimum | 450 px/s |
| Ambang kecepatan serang | 225 px/s |
| Elastisitas pantulan | 0,65 |
| Gesekan gelinding Orb | cukup agar bola berhenti secara wajar |
| timeScale saat membidik | 0,25 |
| Jeda transform | 0,3 s |
| Hit-stop saat menghantam | 50 ms |

*(Nilai-nilai ini hasil konversi dari skala game 32×48; kamu boleh menyetel agar terasa nyaman, tetapi simpan semuanya di config.js.)*

### 4.1 Mode Biped
- Gerak kiri-kanan (A/D atau panah), lompat (Spasi/W/Atas) dengan coyote time, jump buffer, dan lompat variabel.
- Tabrakan AABB terhadap tilemap dengan resolusi per sumbu (tanpa tembus dinding, tanpa tersangkut di sambungan tile).
- Tombol E: interaksi (tarik tuas, dorong atau tarik peti saat berdekatan).
- Mati jika menyentuh musuh, proyektil, hazard, atau jatuh keluar batas bawah level.

### 4.2 Mode Orb
- Hanya muat di lorong 1 tile tinggi.
- **Membidik:** tekan dan tahan tombol kiri mouse; vektor dari titik tekan ke posisi mouse saat ini menentukan **kekuatan** (panjang, dibatasi maksimum) dan **arah** (berlawanan dengan tarikan, gaya slingshot). `timeScale` turun ke 0,25 selama menahan. Tampilkan **garis prediksi** berupa 3-4 titik putus-putus yang mengikuti lintasan sebenarnya, termasuk **satu pantulan pertama**, memakai fungsi murni dari `physics/step.js`.
- **Melepas:** Orb melesat dengan kecepatan sebanding kekuatan.
- Pantulan terhadap tile dan gesekan gelinding di lantai.
- Jika kecepatan ≥ ambang serang: Orb **menyala** (efek visual jelas + jejak) dan bisa mengalahkan musuh. Di bawah ambang, Orb hanya menabrak musuh tanpa merusaknya (dan tidak mati).
- Kebal terhadap kontak musuh. **Tidak** kebal terhadap proyektil, laser, listrik, duri, asam, dan jurang.

### 4.3 Transform
- Tombol Shift atau Q.
- Biped → Orb: selalu bisa (kecuali selama jeda 0,3 s). Momentum Biped terbawa ke Orb.
- Orb → Biped: hanya jika kecepatan Orb di bawah ambang kecil **dan** ada ruang berdiri yang cukup di atas posisi (cek tabrakan). Jika gagal, beri umpan balik visual dan suara (bukan diam saja).
- **Air shot:** transform ke Orb saat di udara otomatis memicu mode bidik (slow-mo) sehingga pemain bisa langsung menembak ke arah baru.
- Tanpa batas energi atau cooldown tembakan (sengaja, untuk tahap ini). Tetapi `config.js` harus punya flag `orbEnergy.enabled = false` dan struktur siap untuk menambahkannya nanti.

### 4.4 Kombo
- Setiap musuh yang dikalahkan dalam satu rangkaian tembakan menambah combo counter. Counter reset saat Orb berhenti atau berada di tanah di bawah ambang cukup lama. Tampilkan di HUD.

### 4.5 Aturan Kematian dan Respawn
- Mati → efek ledakan kecil, jeda singkat, respawn di checkpoint terakhir dengan mode terakhir yang dipakai saat checkpoint diaktifkan.
- Event `player:died` membawa penyebab kematian (`enemy`, `projectile`, `hazard`, `fall`, `crush`) untuk analitik dan umpan balik nanti.

## 5. Musuh dan Objek untuk Prototipe

**Musuh (masing-masing mewarisi `Enemy`, dengan indikator visual lampu: merah = agresif, mati = hijau redup):**
- **Roller:** patroli bolak-balik di platform, berbalik di tepi atau dinding. Kalah oleh Orb di atas ambang.
- **Spiker:** patroli lambat dengan duri. Menyentuhnya saat Biped = mati. Hanya Orb yang bisa mengalahkan.
- **Turret:** diam, menembak proyektil ke arah pemain dengan interval tetap. Proyektil membunuh Biped dan Orb. Turret kalah oleh Orb.

**Objek:**
- **Lever + Door** (tuas hanya bisa ditarik Biped; bisa membuka pintu via ID).
- **Crate** (hanya bisa didorong Biped; Orb tidak bisa).
- **ImpactButton** (hanya aktif jika dihantam Orb di atas ambang serang; membuka pintu via ID).
- **BreakablePanel** (hancur jika ditabrak Orb di atas ambang).
- **Bumper** (memantulkan Orb dengan sudut tetap, gaya pinball).
- **LaserGrid** (pola on/off bisa diatur lewat data, membunuh kedua mode).
- **Checkpoint**, **Goal** (akhir level), **Collectible** (Chip Data, 3 per level).
- Tile hazard: spike lantai dan tile listrik (on/off).

Semua objek yang saling terhubung (tuas → pintu) memakai **id dan target di data JSON**, bukan hard-coded.

## 6. Level Prototipe

### 6.1 Format Data Level (JSON)
Rancang format yang bisa dikembangkan dan **dokumentasikan di ADDING_CONTENT.md**. Minimal:

```json
{
  "meta": { "id": "level_01", "name": "Gudang Servis", "version": 1, "tileSize": 16 },
  "size": { "w": 120, "h": 30 },
  "tiles": { "legend": { "#": "solid", "^": "spike", "~": "electric", ".": "empty" },
             "rows": [ "....", "...." ] },
  "entities": [
    { "type": "PlayerStart", "x": 3, "y": 20 },
    { "type": "Roller", "x": 30, "y": 20, "props": { "range": 6 } },
    { "type": "Lever", "id": "lv1", "x": 50, "y": 20, "props": { "target": "door1" } }
  ],
  "background": { "layers": ["gradient", "far", "near"] }
}
```

Loader harus **memvalidasi** data dan memberi pesan error yang jelas (misalnya tipe entity tidak dikenal, target id tidak ditemukan).

### 6.2 Isi Level 01 "Gudang Servis" (tutorial, ±120 × 30 tile)
Ikuti struktur ini berurutan, dengan terminal kecil berisi teks petunjuk singkat di tiap bagian:

1. **Ruang aman:** lantai datar luas untuk belajar lari dan lompat. Tanpa risiko.
2. **Lompatan pertama:** jurang kecil dengan dasar yang aman (pemain belajar tanpa hukuman besar).
3. **Pemicu mekanik:** musuh Roller diam di lorong yang tidak bisa dilewati. Terminal menjelaskan bola (Shift/Q).
4. **Latihan Orb:** area lapang dengan Roller, ruang salah banyak, tanpa hazard.
5. **Lorong ventilasi (1 tile):** hanya muat Orb, berisi Chip Data pertama.
6. **Tuas dan pintu:** Biped menarik tuas untuk membuka pintu. Perkenalan peran Biped.
7. **Tombol hantaman:** Orb menghantam tombol untuk membuka jalur.
8. **Gabungan:** jurang lebar + musuh di seberang. Pemain harus ganti mode (air shot disarankan).
9. **Spiker + Turret** (pengenalan singkat, satu per satu, dengan checkpoint sebelumnya).
10. **Finish:** pintu keluar.

Letakkan **checkpoint** sebelum bagian 4, 8, dan 9. Letakkan **3 Chip Data**: satu di ventilasi, satu butuh air shot, satu tersembunyi.

Prinsip desain level: tunjukkan sebelum menguji, beri ruang gagal di awal, variasikan tempo, hindari rintangan yang butuh coba-coba buta.

## 7. Aset Prosedural

Semua aset dibuat lewat kode dan di-cache sekali saat startup, agar bisa **diganti dengan file asli nanti tanpa mengubah kode game**.

### 7.1 Sprite (di `render/Sprites.js`)
- Gambar ke `OffscreenCanvas`/canvas tersembunyi menggunakan bentuk geometri (rect, lingkaran, garis) dengan palet terbatas.
- Antarmuka tunggal: `Sprites.get(name, frame?)` mengembalikan canvas atau gambar. **Seluruh game hanya mengambil sprite lewat antarmuka ini**, sehingga mengganti ke spritesheet PNG nanti cukup mengubah isi `Sprites.js`.
- Sprite minimum: Biped (idle, lari 4 frame, lompat, jatuh), Orb (normal, menyala), Roller, Spiker, Turret, proyektil, tile (solid, spike, listrik), tuas (on/off), pintu, peti, tombol, panel rapuh, bumper, checkpoint, goal, Chip Data, terminal.
- **Palet** (di config): putih-abu bersih + aksen oranye untuk stage awal. Sediakan struktur tema (`themes.warehouse`) agar stage lain bisa memakai palet berbeda.
- Latar berlapis (parallax): gradien + 2 layer siluet pabrik prosedural.

### 7.2 Audio (di `audio/Audio.js`)
- Web Audio API, sintesis prosedural (osilator + envelope + noise), tanpa file.
- Efek: lompat, mendarat, transform, tarikan bidik (nada naik sesuai kekuatan), tembakan, pantulan, hantaman keras, musuh hancur, mati, checkpoint, tuas, pintu, laser, proyektil.
- Audio hanya dimulai setelah interaksi pertama pengguna (kebijakan autoplay browser). Sediakan kontrol volume dan mute.
- Musik: loop elektronik minimalis sederhana (boleh sederhana, opsional jika waktu sempit).

### 7.3 Efek (game feel)
Partikel (percikan, ledakan, debu pendaratan, jejak Orb menyala), screen shake kecil, hit-stop 50 ms saat Orb menghantam keras, kilatan saat transform, efek lambat yang terasa saat membidik.

## 8. Alat Bantu Pengembangan (Wajib)

- **DebugOverlay (F1):** FPS, mode, posisi, kecepatan, state, hitbox semua entity, tile yang bertabrakan, ambang serang.
- **Panel tuning langsung (F2):** slider untuk nilai penting di `config.js` yang bisa diubah saat game berjalan (gravitasi, kecepatan lompat, tembakan maksimum, elastisitas, ambang serang, timeScale bidik). Tombol "salin nilai ke clipboard".
- **Pemilih level dan teleport checkpoint** di mode debug.
- **Reload level tanpa refresh halaman** (tombol R).
- Mode **step frame** (pause + maju satu frame) untuk debugging tabrakan.

## 9. Pengujian

Tulis tes ringan untuk fungsi murni (tanpa framework wajib; boleh `node --test` atau halaman `tests.html`):
- Tabrakan circle vs AABB (sudut, sisi, tile tunggal).
- Pantulan Orb: energi tidak bertambah, tidak tembus dinding pada kecepatan maksimum (uji tunneling dengan sub-stepping).
- Prediksi garis cocok dengan lintasan nyata Orb untuk input yang sama.
- Validasi level JSON (ID rusak, tipe tidak dikenal).

## 10. Rencana Kerja Bertahap

**Kerjakan fase demi fase. Setelah tiap fase, pastikan semua kriteria terpenuhi, lalu laporkan ringkas apa yang dibuat dan apa yang belum, sebelum lanjut.**

**Fase 1: Fondasi.** Struktur folder, game loop fixed timestep, Input, Camera, scene manager, config.js, Renderer dasar. *Kriteria: kotak bisa digerakkan di layar terskala dengan FPS stabil.*

**Fase 2: Fisika dan Biped.** Tilemap collision, Biped lengkap (coyote, buffer, lompat variabel). *Kriteria: bergerak mulus, tidak tersangkut di sambungan tile, tidak menembus dinding.*

**Fase 3: Orb dan Transform.** Bidikan slow-mo, garis prediksi, tembakan, pantulan, ambang serang, transform + aturan, air shot, momentum. *Kriteria: garis prediksi akurat, tidak ada tunneling, transform gagal memberi umpan balik.*

**Fase 4: Musuh dan Objek.** Registry, Roller, Spiker, Turret, proyektil, objek level, kematian dan respawn, kombo. *Kriteria: semua aturan kematian di tabel di bawah terpenuhi.*

**Fase 5: Level dan Aset.** Loader dan validator, Level 01 lengkap, sprite prosedural, audio prosedural, partikel, hit-stop, shake, HUD, menu/pause/game over. *Kriteria: level 01 bisa diselesaikan dari awal sampai akhir.*

**Fase 6: Alat dan Dokumentasi.** Debug overlay, panel tuning, tes, README, ARCHITECTURE.md, ADDING_CONTENT.md. *Kriteria: seorang pengembang baru bisa menambah musuh baru hanya dengan mengikuti ADDING_CONTENT.md.*

### Tabel aturan kematian (harus lolos)

| Penyebab | Biped | Orb |
|---|---|---|
| Sentuh musuh | Mati | Kebal (musuh kalah jika Orb di atas ambang) |
| Proyektil musuh | Mati | Mati |
| Laser, listrik, duri, asam | Mati | Mati |
| Jatuh ke jurang | Mati | Mati |
| Remuk (platform menghimpit) | Mati | Mati |

## 11. Definisi Selesai (Definition of Done)

- Game berjalan di Chrome dan Firefox terbaru lewat server statis sederhana.
- Level 01 bisa diselesaikan; semua mekanik di bagian 4 dan 5 bekerja.
- Tidak ada angka ajaib di luar `config.js`.
- Menambah musuh baru, objek baru, atau level baru tidak memerlukan perubahan pada core (hanya file baru + registrasi/data).
- Mengganti sprite prosedural dengan PNG hanya mengubah `Sprites.js`.
- Dokumentasi di `/docs` akurat dan sesuai kode.
- Kode bebas error di konsol dan tidak ada kebocoran (listener atau entity yang tidak dibersihkan saat ganti level).

## 12. Aturan Kerja untuk Kamu (Agen)

- Jika ada ambiguitas kecil, ambil keputusan terbaik, **catat asumsinya di ARCHITECTURE.md**, dan lanjut. Hanya bertanya jika keputusan itu mengubah desain secara signifikan.
- Jangan menambah fitur di luar daftar ini (mis. boss, stage 2-6, sistem energi). Tapi pastikan strukturnya siap menerimanya.
- Utamakan kode sederhana yang terbaca daripada optimasi dini.
- Di akhir, berikan: ringkasan arsitektur, daftar nilai tuning yang sudah disetel beserta alasannya, masalah yang diketahui, dan 5 saran langkah pengembangan berikutnya.