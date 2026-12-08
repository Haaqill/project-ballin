# Arsitektur UNIT-B

## 1. Ringkasan dan Status Fase

Proyek ini adalah prototipe platformer 2D menggunakan HTML5 Canvas, JavaScript ES Modules, dan server statis. Resolusi internal adalah 480×270 px dengan scaling CSS 16:9 dan `image-rendering: pixelated`.

Status kode saat ini:

- **Fase 1 - fondasi:** tersedia.
- **Fase 2 - tilemap dan Biped:** tersedia.
- **Fase 3 - Orb dan transform:** tersedia.
- **Fase 4 - musuh dan objek:** tersedia.
- **Fase 5 - Level 01 lengkap dan aset:** tersedia (Sprites, Audio, Particles, HUD, parallax, Pause/Level Complete, Level 01 120×30 dan Level 02 60×20).
- **Fase 6 - alat debug dan dokumentasi tambahan:** tersedia (`DebugOverlay` F1–F4, FPS, hitbox entitas, god mode, warp checkpoint, dan progresi multi-level).

Scene Menu, Play, Pause, dan GameOver (Level Complete) aktif dan terhubung ke alur game. Level `level_01.json` berukuran 120×30 tile dengan 10 bagian tutorial lengkap sesuai spesifikasi.

## 2. Cara Menjalankan

ES Modules tidak berjalan andal melalui `file://`, jadi proyek harus dilayani lewat HTTP:

```bash
npx serve .
```

atau:

```bash
python -m http.server 8080
```

Buka `http://localhost:8080`.

Kontrol saat ini:

- Kiri/kanan: `A/D` atau panah.
- Lompat: `W`, panah atas, atau `Space`.
- Transform: `Q` atau `Shift`.
- Reload level: `R`.
- Memulai demo: `Space` atau klik kiri.
- Bidik Orb: tahan klik kiri di mana saja (mengambil anchor di ruang layar internal 480×270), tarik ke arah berlawanan dari target, lalu lepaskan. Klik kanan atau `Esc` membatalkan bidikan.
- Debug overlay: `F1` (toggle), `F2` (hitbox entitas), `F3` (god mode), `F4` (warp checkpoint/goal).

## 3. Struktur Folder

Struktur root mengikuti susunan deployment:

```text
root/
  index.html
  assets/
    audio/
    images/
    data/levels/       # JSON sumber
  css/
    styles.css
  js/                  # seluruh modul JavaScript langsung di root js/
    unitb-bootstrap.js
    settings.js, Game.js, Player.js, PlayScene.js, ...
  scripts/
    build-level-modules.mjs
```

Struktur proyek:

- `index.html`: shell halaman dan Canvas.
- `css/styles.css`: stylesheet game.
- `js/unitb-bootstrap.js`: bootstrap EventBus, Input, RNG, Time, Camera, Renderer, dan Game.
- `js/settings.js`: tuning dan palet tema saat ini.
- Semua file JavaScript game berada langsung di root `js/` tanpa subfolder. Isinya meliputi loop/input/kamera, fisika, entity dan objek, level, scene, renderer, audio, serta debug.
- `scripts/build-level-modules.mjs`: generator modul level dari JSON sumber.
- `assets/data/levels/`: JSON sumber level.
- `assets/audio/` dan `assets/images/`: tempat aset audio/gambar eksternal jika ditambahkan; saat ini aset dibuat secara prosedural.
- `tests/`: `physics.test.mjs`, `phase4.test.mjs`, dan `phase5.test.mjs`.
- `docs/SPEC.MD`: spesifikasi proyek.
- `README.md`: instruksi singkat dan kontrol yang sudah tersedia.
- Overlay debug menampilkan posisi, kecepatan, vektor kecepatan, normal tabrakan terakhir, status `resting`, tile kontak, dan peringatan invarian.

## 4. Alur Data

1. `unitb-bootstrap.js` membuat dependency inti dan memulai `Game` dengan scene Menu.
2. `MenuScene` mengatur binding keyboard lalu membuat `PlayScene` setelah tombol jump ditekan atau mouse diklik.
3. `PlayScene` memuat modul runtime level relatif terhadap URL modulnya, membuat `Level`, dan menemukan entity `PlayerStart`.
4. Setiap fixed tick, `Game` memanggil `PlayScene.update(dt)`.
5. `PlayScene` meneruskan Input dan Level ke `Player.update(...)`.
6. `Player` memanggil `stepBiped` atau `stepOrb` dari `js/step.js`.
7. Fungsi step mengubah state dan memanggil resolver collision; keduanya mengembalikan state baru.
8. `PlayScene` memperbarui kamera, memproses aim mouse Orb, dan memicu hit-stop/screen shake.
9. `Renderer` memanggil `scene.render(ctx, camera)`; render membaca state dan tidak menjalankan simulasi utama.
10. `Level.render(...)` menggambar tile solid, spike, dan listrik secara langsung dengan Canvas.

Reload level menggunakan tombol `R` akan memanggil ulang `PlayScene.reloadLevel()`. JSON tetap menjadi format sumber level; `scripts/build-level-modules.mjs` menghasilkan modul JavaScript untuk runtime agar hosting yang menolak request `.json` (HTTP 403) tidak menghalangi pemuatan level. Jalankan generator setelah mengubah JSON dan sertakan folder `assets/`, `css/`, serta `js/` di ZIP dengan `index.html` di root.

## 5. Aturan Arsitektur

- Loop menggunakan fixed timestep **1/120 detik** dengan akumulator; render dilakukan terpisah dari update.
- `Time.step(dt)` mengalikan dt dengan `timeScale`, lalu mengembalikan nol saat hit-stop aktif.
- `stepBiped` dan `stepOrb` menerima state dan level, mengembalikan state baru, dan tidak mengakses DOM atau EventBus.
- Prediksi Orb di `predictOrbTrajectory` memakai `stepOrb`, bukan implementasi lintasan terpisah.
- Pergerakan Biped diselesaikan per sumbu dengan collision AABB.
- Orb memakai lingkaran sebagai state pusat/radius lalu memeriksa lingkaran terhadap tile AABB.
- Konfigurasi nomor dan palet Warehouse terpusat di `CONFIG`.
- Base `Entity` dan hook `abilities = []` pada `Player` disediakan untuk ekstensi.
- EventBus tersedia dan dipakai untuk beberapa event aktual; tidak ada subscriber sistem saat ini.
- `ENTITY_REGISTRY` mendefinisikan tipe musuh dan objek yang dapat dibuat dari Level JSON.

## 6. Sistem Inti

### Game dan Time

`Game.frame(...)` membatasi delta mentah ke `CONFIG.loop.maxFrameDelta`, mengisi accumulator, lalu menjalankan maksimal 12 fixed updates per frame. Bila tertinggal terlalu jauh, accumulator dikosongkan.

`Time` menyediakan `timeScale` dan hit-stop. Bidikan Orb mengatur timeScale menjadi 0,25 sementara mouse ditahan, jika mode Orb dan aim aktif.

### Input

`Input` mendukung held, pressed, dan released untuk keyboard serta mouse kiri. Binding dapat diubah lewat `setBindings` dan `rebind`. Mouse dikonversi dari koordinat layar ke koordinat Canvas internal; untuk world position, PlayScene menambah offset kamera.

### Kamera

Camera mengikuti target dengan smoothing eksponensial, look-ahead berdasarkan kecepatan, dan screen shake acak berbasis RNG. PlayScene membatasi camera ke luas level dengan nilai antara nol dan `pixelWidth - camera.width`.

### Biped

Biped berukuran 12×20. Fitur aktual:

- akselerasi/deakselerasi halus;
- coyote time 0,1 detik;
- jump buffer 0,12 detik;
- lompat variabel saat tombol dilepas;
- gravitasi 600 px/s²;
- resolusi collision horizontal dan vertikal terhadap tile solid.

Nilai didasarkan pada `CONFIG.biped` dan `CONFIG.physics.gravity`.

### Orb

Orb berdiameter 10 px. Skema bidik menggunakan **anchor-relative drag** di ruang layar internal (480×270), bukan di ruang dunia atau relatif terhadap posisi bola:

- Saat klik kiri ditekan (atau saat sudah ditahan ketika masuk air-shot), `aimAnchor` disimpan di koordinat layar internal.
- Vektor tarikan `drag = currentMouse - aimAnchor` diteruskan ke fungsi murni `computeLaunchVelocity(drag, CONFIG)` di `js/step.js`. Baik tembakan nyata maupun garis prediksi memanggil fungsi yang sama.
- Arah tembakan berlawanan dengan `drag` (gaya slingshot), dengan kekuatan `min(|drag|, maxPullDistance) / maxPullDistance` dan kecepatan hingga 450 px/s. Tarikan di bawah `aimDeadZone` (4 px) membatalkan tembakan saat dilepas; klik kanan atau `Esc` membatalkan bidikan seketika.
- Indikator tarikan (garis dari anchor ke kursor + bar kekuatan) digambar di ruang layar, sedangkan garis prediksi (8 titik, 6 fixed steps per titik) digambar mulai dari pusat Orb di ruang dunia.

Algoritma tabrakan lingkaran dan simulasi Orb:

- **Sub-stepping adaptif:** jumlah sub-langkah = `max(1, ceil(maxDisplacement / (radius * 0.5)))`.
- **Deteksi dan filtrasi sisi internal:** setiap tile solid yang tumpang tindih dengan bounding box lingkaran dicek titik terdekatnya (`clamp(center, tile.min, tile.max)`). Komponen normal yang mengarah keluar dari sisi yang berbatasan dengan tile solid lain diabaikan untuk mencegah *ghost collision* di sambungan lantai/dinding.
- **Resolusi iteratif:** semua kontak tumpang tindih diurutkan berdasarkan kedalaman penetrasi terdalam dan diselesaikan hingga `collisionIterations` (4) iterasi dengan normal yang dihitung ulang setiap iterasi. Jika pusat berada di dalam AABB, normal diambil dari sumbu penetrasi terkecil; jika tepat di sudut/tepi (`dist ≈ 0`), fallback ke arah kebalikan kecepatan.
- **Rest threshold pantulan:** jika kecepatan sepanjang normal (`|dot(v, n)|`) di bawah `bounceRestThreshold` (25 px/s), komponen normal dinolkan agar bola tidak bergetar memantul kecil.
- **Koreksi darurat & invarian:** jika setelah semua iterasi masih tersisa penetrasi solid, koreksi darurat mendorong bola keluar sepanjang normal terbaik dan mencatat peringatan ke `DebugOverlay`.
- **Sleep state (`resting`):** saat menyentuh tanah dan laju total di bawah `sleepSpeedThreshold` (8 px/s) selama `sleepStepsRequired` (4) langkah berturut-turut, kecepatan disetel ke 0 dan `resting = true` (posisi identik tanpa drift selama tanah penyangga masih ada).
- **Interpolasi render:** `Game` mengirim `alpha = accumulator / fixedStep` ke renderer; `Player.render` menginterpolasi `lerp(prevPos, pos, alpha)` dan hanya membulatkan koordinat saat menggambar.

### Transform

- Biped → Orb: dapat dilakukan bila jeda transform habis; momentum Biped dibawa ke Orb.
- Transform ke Orb di udara otomatis masuk mode bidik (slow-mo); jika klik kiri sudah ditahan saat itu, `aimAnchor` langsung diambil pada posisi kursor saat itu.
- Orb → Biped: gagal bila kecepatan Orb di atas 35 px/s atau tidak ditemukan ruang berdiri. Posisi Biped dihitung dari titik kontak bawah yang stabil (`bottom Orb = bottom Biped`), dengan pencarian geser horizontal hingga `transformHorizontalSearch` (6 px) sebelum menyatakan gagal.
- Kegagalan memberi outline merah dan teks umpan balik selama `transformFeedbackTime`.
- Jeda transform 0,3 detik juga memberikan umpan balik jika transform dipanggil terlalu cepat.

## 7. Daftar Event EventBus

Event aktual yang dipancarkan kode:

| Event | Payload | Pemancar |
|---|---|---|
| `scene:entered` | `{ scene: "play" }` | `PlayScene.enter()` |
| `mode:changed` | `{ mode: "orb", airShot }` atau `{ mode: "biped" }` | `Player.tryTransform()` |
| `orb:launched` | `{ vx, vy }` | `PlayScene.updateOrbInput()` |
| `orb:impact` | `{ speed }` | `PlayScene.update()` |
| `player:died` | `{ cause: "fall", respawned: true }` | `Player.respawn()` |
| `enemy:defeated` | `{ type, enemy }` | `Enemy.defeat()` |
| `lever:changed` | `{ id, target, active }` | `Lever.interact()` |
| `impact-button:activated` | `{ id, target }` | `ImpactButton.update()` |
| `panel:broken` | `{ id }` | `BreakablePanel.update()` |
| `checkpoint:activated` | `{ id, mode }` | `Checkpoint.update()` |
| `goal:reached` | `{ id }` | `Goal.update()` |
| `collectible:collected` | `{ id }` | `Collectible.update()` |
| `player:died:accepted` | `{ cause, respawnDelay }` | `PlayScene.handleDeath()` |

`PlayScene` berlangganan `player:died` untuk menjadwalkan respawn singkat. Sistem lain saat ini belum memakai subscriber sebagai dependency wajib; event musuh, objek, dan kematian tetap tersedia melalui EventBus.

## 8. Format Level

Level sumber disimpan sebagai JSON di `assets/data/levels/level_01.json`; generator membuat `js/level_01.js` sebagai modul runtime dengan bentuk data yang sama:

```json
{
  "meta": { "id": "...", "name": "...", "version": 1, "tileSize": 16 },
  "size": { "w": 60, "h": 17 },
  "tiles": {
    "legend": { "#": "solid", "^": "spike", "~": "electric", ".": "empty" },
    "rows": ["..."]
  },
  "entities": [
    { "type": "PlayerStart", "x": 48, "y": 224 }
  ],
  "background": { "layers": ["gradient", "far", "near"] }
}
```

Validator `Level.validate(...)` memeriksa:

- objek level;
- `meta.id` dan `meta.name`;
- `size.w` dan `size.h` berupa integer;
- legend dan rows;
- jumlah serta panjang rows;
- simbol tile ada di legend;
- tipe tile termasuk `empty`, `solid`, `spike`, atau `electric`;
- `entities` berupa array.

`PlayerStart` diperlakukan sebagai entity khusus dan tidak dibuat melalui registry. Semua tipe lain harus terdaftar di `ENTITY_REGISTRY`; Level membuat instance saat konstruksi.

Entity dapat menyertakan `id` dan `props.target`. Level memvalidasi bahwa target ID yang dirujuk ada di daftar entity; ini digunakan untuk Lever/ImpactButton → Door.

Level `level_01.json` berisi platform pengujian, satu marker `PlayerStart`, dan tile solid/spike. Belum memiliki 120×30 tile dan urutan tutorial dari spesifikasi.

## 9. Tabel Aturan Kematian

`PlayScene` menangani `player:died` dan menjadwalkan respawn selama jeda singkat. Pemain kembali ke checkpoint aktif dan mempertahankan mode saat checkpoint diaktifkan; jika belum ada checkpoint, kembali ke `PlayerStart` dengan mode Biped.

Musuh dan objek yang aktif diperbarui oleh `PlayScene` dari daftar entity dinamis Level.

| Penyebab | Biped | Orb | Status kode |
|---|---|---|---|
| Sentuh musuh | Mati | Kebal; musuh kalah bila kecepatan Orb ≥ ambang serang | Roller, Spiker, dan Turret |
| Proyektil | Mati | Mati | Turret membuat `Projectile` |
| Laser, listrik, duri, asam | Mati | Mati | Laser aktif dan spike/electric tile mendukung hazard |
| Jatuh ke jurang | Mati dan respawn | Mati dan respawn | Implementasi umum setelah pemain melewati batas bawah level |
| Remuk/platform menghimpit | Mati | Mati | Pemeriksaan overlap solid umum tersedia, belum ada platform bergerak penghimpit |

Tile spike dan electric memiliki flag `hazard: true` di `TileTypes.js`, tetapi tidak ada pengecekan overlap atau pemanggilan kematian pada level saat ini.

## 10. Keputusan dan Asumsi

- TileSize diambil dari `meta.tileSize`, dengan fallback `CONFIG.physics.tileSize`.
- Titik `PlayerStart` diperlakukan sebagai koordinat y dasar/lantai; constructor Player menggeser y ke atas sebesar tinggi Biped.
- Area Biped yang keluar batas bawah level dianggap jatuh dan respawn ke start.
- State transform disimpan langsung pada `Player`, bukan state-machine class terpisah.
- Prediksi Orb dibuat dalam 8 sampel dengan jarak 6 fixed steps per sampel (di `PlayScene`), menggunakan `predictOrbTrajectory` dan `computeLaunchVelocity` yang sama dengan tembakan nyata.
- Vektor bidik dihitung di ruang layar internal (480×270) agar pergerakan kamera saat slow-mo tidak menggeser arah tarikan.
- Simulasi berjalan penuh dalam float; pembulatan `Math.round` hanya dilakukan saat render.
- Nilai threshold baru (`aimDeadZone`, `bounceRestThreshold`, `sleepSpeedThreshold`, `sleepStepsRequired`, `collisionIterations`, `transformHorizontalSearch`) dipilih agar stabil pada fixed step 1/120 s dan dapat disetel dari `CONFIG.orb`.
- Kode memperlakukan screen camera sebagai viewport 480×270 dan membatasi camera ke bounds level.
- `PauseScene` dan `GameOverScene` dibuat sebagai kelas placeholder, tanpa lifecycle atau kontrol yang terhubung.

## 11. Masalah yang Diketahui

Perbandingan dengan SPEC.MD:

- Sistem musuh/objek Fase 4 tersedia sebagai class data-driven, tetapi aset visual masih bentuk Canvas sederhana.
- Belum ada folder sistem sprite, audio, partikel, HUD, atau dokumen `ADDING_CONTENT.md`.
- Musuh/objek tidak ditambahkan secara penuh ke desain tutorial Level 01; level JSON saat ini hanya berisi sampel smoke-test untuk sebagian tipe.
- `R` reload berfungsi, tetapi F1/F2, panel tuning, step frame, dan teleport checkpoint belum diimplementasikan.
- Kombinator combo tersedia sebagai counter/reset dasar tetapi tidak bertambah dari musuh yang dikalahkan karena musuh belum ada.
- Sprite semua digambar langsung atau memakai bentuk Canvas; belum ada `Sprites.js` dan cache sprite.
- Belum ada audio Web Audio atau musik.
- Menu dan Pause/GameOver tidak membentuk alur pause/game-over lengkap.
- Level belum mengikuti 10 bagian tutorial.
- Lorong 1 tile untuk Orb belum divalidasi atau dibatasi khusus.
- Tes tunneling saat ini memastikan state finite dan batas kasar, bukan assert ketat bahwa batas tile tidak dilewati pada semua kecepatan maksimum.
- Prediksi memiliki tes kesamaan untuk titik pertama; belum ada tes pantulan pertama end-to-end pada semua orientasi.
- `Level.validate` menangani tile tetapi tidak memvalidasi keberadaan `PlayerStart`, target ID, atau tipe entity; pemeriksaan PlayerStart dilakukan di `PlayScene`.
- Beberapa angka visual dan layout tetap berada di scene/renderer (misalnya y lantai visual 205/235), jadi tidak seluruh nilai UI berasal dari `settings.js`.
- Collision Orb memiliki beberapa lapisan clamp dan resolver; perilaku sudut padat masih perlu pengujian visual dan koreksi tambahan.

## 12. Riwayat Perubahan

- **Fase 1:** bootstrap HTML/Canvas, fixed-step game loop, scene manager, input, camera, RNG, EventBus, renderer dasar, menu, dan scene demo.
- **Fase 2:** Level JSON, validator dasar, tipe tile, AABB tile collision, coyote time, jump buffer, lompat variabel, dan reload level.
- **Fase 3:** mode Orb, bidikan mouse slingshot, slow-motion aim, prediksi lintasan, pantulan, sub-stepping, transform, air-shot, visual attack threshold, hit-stop, dan screen shake.
- **Fase 4:** registry entity, Roller/Spiker/Turret dan Projectile, Lever/Door, Crate, ImpactButton, BreakablePanel, Bumper, LaserGrid, Checkpoint, Goal, dan Collectible. Penanganan kematian dan respawn terintegrasi ke PlayScene.
- **Fase 5:** sprite prosedural ter-cache di `Sprites.js`, audio prosedural Web Audio di `Audio.js`, sistem partikel (`Particles.js`), `Hud.js`, `Terminal.js`, latar parallax 2-layer, alur `PauseScene`/`GameOverScene`, dan `level_01.json` (120×30, 10 bagian tutorial).
- Runtime level dimuat dari modul JavaScript hasil generator; JSON sumber dipakai untuk authoring dan diverifikasi tetap sinkron oleh tes.
- Dokumentasi ini ditulis berdasarkan kode yang ada saat ini dan tidak menganggap fitur SPEC.MD sebagai implementasi.

### Bagian yang Tidak Bisa Dipastikan Sepenuhnya

- Tidak ada bukti browser otomasi bahwa mouse dan keyboard bekerja di Chrome/Firefox terbaru pada pembukaan interaktif saat dokumentasi ini ditulis.
- Stabilitas collision lingkaran pada sudut tile beruntun dan kecepatan maksimum belum dapat dipastikan hanya lewat tes saat ini.
- Perilaku kamera pada level yang lebih pendek atau lebih sempit dari viewport perlu diuji visual.
- Urutan enemy-free level dan batas bawah level membuat respawn fall sulit dipastikan konsisten pada semua posisi; belum ada kasus browser yang direkam.
