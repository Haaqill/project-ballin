# Arsitektur UNIT-B

Dokumen ini mencerminkan kode **saat ini**. Jika kode berubah, perbarui dokumen ini di tugas yang sama. Panduan menambah konten ada di [`ADDING_CONTENT.md`](./ADDING_CONTENT.md). Spesifikasi awal ada di `docs/SPEC.md` (file ini masuk `.gitignore`).

## 1. Ringkasan dan Status Fase

Prototipe platformer 2D dengan HTML5 Canvas dan JavaScript ES Modules murni, tanpa framework dan tanpa library fisika. Resolusi internal 480×270 px, diskalakan lewat CSS 16:9 dengan `image-rendering: pixelated`. Pemain adalah robot UNIT-B dengan dua mode: **Biped** (lari, lompat, interaksi) dan **Orb** (bola yang ditembak dengan gaya slingshot).

| Fase | Status |
|---|---|
| 1. Fondasi (loop, input, kamera, scene) | Ada |
| 2. Tilemap dan Biped | Ada |
| 3. Orb dan transform | Ada |
| 4. Musuh dan objek | Ada |
| 5. Level 01, aset prosedural, HUD, audio, partikel, scene | Ada |
| 6. Alat debug, dokumentasi | Sebagian: overlay F1–F4 dan panel tuning F6 ada; step frame belum |
| 7. Menu, progres, Level 3, perbaikan bug | Ada: menu utama (Continue, Level Select), penyimpanan progres, `level_03`, harness simulasi headless |

Level yang tersedia: `level_01` "Gudang Servis" (120×30 tile, 10 bagian tutorial), `level_02` (60×20 tile), dan `level_03` "Ruang Kontrol" (112×24 tile). Urutan progres lewat `CONFIG.levels`.

## 2. Cara Menjalankan

ES Modules tidak andal lewat `file://`, jadi layani lewat HTTP dari folder root proyek:

```bash
npx serve .
# atau
python -m http.server 8080
```

Buka `http://localhost:8080`. Tes: `node --test` (diuji di Node 22; 97 tes termasuk simulasi permainan headless).

**Setelah mengubah JSON level**, jalankan `node scripts/build-level-modules.mjs`. Game memuat modul `js/level_XX.js`, bukan JSON (lihat bagian 8).

| Tombol | Fungsi |
|---|---|
| A/D atau panah | Gerak (Biped) |
| W, panah atas, Space | Lompat |
| Q atau Shift | Transform Biped ↔ Orb |
| E | Interaksi (tuas, dorong peti) |
| Tahan klik kiri, tarik, lepas | Bidik dan tembak Orb |
| Klik kanan atau Esc | Batalkan bidikan |
| P atau Esc | Pause (Esc diabaikan saat membidik) |
| Backspace (saat pause) | Kembali ke menu utama |
| W/S atau panah, Enter/Space atau klik (menu) | Pilih dan konfirmasi; Esc kembali dari Level Select |
| R | Muat ulang level |
| M | Mute |
| N | Musik on/off |
| - / = | Volume master |
| F1 | Overlay debug |
| F2 | Hitbox entity |
| F3 | God mode (mengabaikan semua kematian kecuali jatuh) |
| F4 | Warp ke checkpoint atau goal berikutnya |
| F6 | Panel tuning |

Binding dibaca dari `CONFIG.input.keys` di `js/settings.js`.

## 3. Struktur Folder

```text
root/
  index.html                 # shell halaman + <canvas id="game">
  css/styles.css             # gaya canvas dan panel tuning
  js/                        # SEMUA modul game, datar (tanpa subfolder)
  assets/
    data/levels/             # JSON sumber level (authoring)
    audio/                   # kosong; semua suara dan musik dibuat prosedural lewat kode
    images/credits/          # foto untuk layar Credits (placeholder anggota_1.png, anggota_2.png)
  scripts/build-level-modules.mjs   # JSON -> js/level_XX.js
  tests/                     # *.test.mjs (node --test) + harness.mjs (bukan tes)
  docs/                      # ARCHITECTURE.md, ADDING_CONTENT.md, SPEC.md
```

Folder `js/` sengaja datar; `tests/phase6.test.mjs` menguji bahwa isinya hanya file. Pengelompokan per fungsi:

| Fungsi | File |
|---|---|
| Bootstrap | `unitb-bootstrap.js` |
| Konfigurasi dan tuning | `settings.js`, `TuningModel.js`, `TuningPanel.js` |
| Inti | `Game.js`, `Input.js`, `Camera.js`, `Time.js`, `EventBus.js`, `Rng.js`, `Renderer.js` |
| Fisika (fungsi murni) | `step.js`, `collision.js` |
| Pemain | `Player.js` |
| Entity dasar | `Entity.js`, `Enemy.js` |
| Musuh | `Roller.js`, `Spiker.js`, `Turret.js`, `Projectile.js` |
| Objek level | `Lever.js`, `Door.js`, `Crate.js`, `ImpactButton.js`, `BreakablePanel.js`, `Bumper.js`, `LaserGrid.js`, `Checkpoint.js`, `Goal.js`, `Collectible.js`, `Terminal.js` |
| Level | `Level.js`, `TileTypes.js`, `registry.js`, `level_01.js`, `level_02.js`, `level_03.js` (dihasilkan generator) |
| Scene | `MenuScene.js`, `LevelSelectScene.js`, `CreditsScene.js`, `PlayScene.js`, `PauseScene.js`, `GameOverScene.js` |
| Data credits | `credits.js` (daftar nama, NRP, foto) |
| Progres | `SaveData.js` (localStorage), `LevelCatalog.js` (nama dan jumlah chip tiap level untuk menu) |
| Tampilan | `Sprites.js`, `Particles.js`, `Hud.js` |
| Suara | `Audio.js`, `Synth.js`, `MusicPlayer.js`, `AudioDirector.js`, `PlayerAudio.js`, `Footsteps.js`, `EntityAudio.js`; data: `audioConfig.js`, `audioDefs.js`, `musicDefs.js`, `audioEvents.js`, `audioEntities.js` |
| Debug | `DebugOverlay.js` |

## 4. Alur Data

1. `unitb-bootstrap.js` membuat `EventBus`, `Input`, `Rng`, `Time`, `Camera`, `Renderer`, `Audio`, `Game`, dan `TuningPanel`, lalu memulai `MenuScene`.
2. `MenuScene.enter()` memasang binding tombol. Menu menawarkan CONTINUE (atau NEW GAME bila belum ada save), LEVEL SELECT, dan CREDITS. `LevelSelectScene` menampilkan level terkunci/terbuka; memulai level membuat `new PlayScene(game, index)`.
3. `PlayScene` memuat `./level_XX.js` lewat `import()` dinamis (nama dari `CONFIG.levels[levelIndex]`), membuat `Level`, dan mencari entity `PlayerStart`. Error pemuatan disimpan di `loadingError`.
4. `Game.frame()` mengisi akumulator dan memanggil `scene.update(dt)` per fixed step 1/120 s (maksimum 12 per frame). `dt` sudah dikalikan `timeScale`.
5. `PlayScene.update` menangani tombol debug, pause, reload; lalu `Player.update` (memanggil `stepBiped` atau `stepOrb`), `updateEntities` (`EntityUpdater.js`), input bidik Orb, hit-stop/shake, deteksi jatuh, dan kamera.
6. `Game` memanggil `Renderer.render(scene, camera, alpha)`; `PlayScene.render` menggambar latar parallax, `Level.render` (tile lalu semua entity), proyektil, partikel, pemain, garis prediksi, HUD, dan debug overlay. Render hanya membaca state.

`R` memanggil `reloadLevel()` pada level yang sama. Konstruktor `PlayScene` memanggil `game.save.enterLevel(index)`; event `goal:reached` memanggil `game.save.completeLevel(index, chipIds)` lalu memuat level berikutnya (atau `GameOverScene` bila itu level terakhir, yang kembali ke menu utama).

## 5. Aturan Arsitektur

- Fixed timestep 1/120 s; render terpisah dan menerima `alpha` untuk interpolasi.
- `Time.step(dt)` mengembalikan 0 saat hit-stop dan `dt * timeScale` selain itu. Slow-mo bidik mengubah `timeScale`, bukan frekuensi render.
- `stepBiped`, `stepOrb`, dan resolver tabrakan adalah fungsi yang menerima state dan mengembalikan state baru, tanpa DOM dan tanpa EventBus.
- Garis prediksi memakai `predictOrbTrajectory` (berbasis `stepOrb`) dan `computeLaunchVelocity`, fungsi yang sama dengan tembakan nyata.
- Nilai tuning ada di `CONFIG`. **Baca nilai dari `CONFIG` saat dipakai, jangan di-cache di level modul**, karena panel tuning mengubahnya saat game berjalan.
- Section `physics`, `biped`, dan `orb` di `CONFIG` sengaja tidak dibekukan agar bisa dituning; section lain dibekukan.
- Format level: JSON adalah sumber, modul JS adalah yang dimuat runtime.
- `ENTITY_REGISTRY` memetakan nama tipe ke class. Musuh atau objek baru juga perlu satu entri di `UPDATERS` (`EntityUpdater.js`). Lihat `ADDING_CONTENT.md`.
- `Entity` dan hook `Player.abilities = []` disediakan untuk ekstensi.

## 6. Sistem Inti

### Game, Time, Kamera, Input

- `Game.frame` membatasi delta mentah ke `CONFIG.loop.maxFrameDelta` (0,25 s); jika 12 update tidak cukup, akumulator dikosongkan.
- `Camera`: mengikuti target dengan smoothing eksponensial, look-ahead dari kecepatan, dan screen shake berbasis `Rng`. `PlayScene` membatasi kamera ke ukuran level.
- `Input`: keyboard (held, pressed, released) dan mouse kiri. Mouse dikonversi ke koordinat canvas internal 480×270. Listener mousedown hanya di canvas, jadi elemen DOM (panel tuning) tidak memicu bidikan. Semua `keydown` di-`preventDefault`, jadi kolom teks DOM tidak bisa diisi saat game aktif.

### Biped

Ukuran 12×20. Akselerasi dan deselerasi halus, coyote time 0,1 s, jump buffer 0,12 s, lompat variabel (`jumpCutMultiplier`), tabrakan AABB per sumbu terhadap tile solid. Kecepatan jatuh dibatasi sama dengan nilai `physics.gravity`.

### Orb

Diameter 10 px. **Skema bidik:** saat klik kiri ditekan (atau saat sudah ditahan ketika masuk air shot), `aimAnchor` disimpan di koordinat layar internal. `drag = mouse - aimAnchor`. Arah tembakan berlawanan dengan `drag`; kekuatan = `min(|drag|, maxPullDistance) / maxPullDistance`; kecepatan hingga `maxLaunchSpeed`. Tarikan di bawah `aimDeadZone` membatalkan tembakan. Posisi bola dan kursor tidak memengaruhi arah. Prediksi: 8 titik, 6 fixed step per titik (di `PlayScene.renderAimTrajectory`).

Tabrakan dan simulasi Orb (`step.js`, `collision.js`):

- **Sub-stepping adaptif:** jumlah sub-langkah = `max(1, ceil(maxDisplacement / (radius * 0.5)))`.
- **Sisi internal diabaikan:** normal dari titik terdekat pada AABB; komponen yang menghadap tile solid tetangga dibuang agar tidak ada ghost collision di sambungan lantai.
- **Resolusi iteratif:** kontak diurutkan menurut penetrasi dan diselesaikan hingga `collisionIterations` kali dengan normal yang dihitung ulang. Pusat di dalam AABB memakai sumbu penetrasi terkecil; jarak nol memakai arah kebalikan kecepatan.
- **Pantulan:** hanya komponen sepanjang normal; di bawah `bounceRestThreshold` dinolkan.
- **Sleep:** di tanah dengan laju di bawah `sleepSpeedThreshold` selama `sleepStepsRequired` langkah, kecepatan jadi 0 dan `resting = true`.
- **Koreksi darurat dan invarian:** jika masih ada penetrasi, bola didorong keluar dan peringatan dicatat ke `DebugOverlay`.
- **Interpolasi render:** `lerp(prevPos, pos, alpha)`; pembulatan hanya saat menggambar.

Orb menyala dan bisa mengalahkan musuh jika laju ≥ `attackSpeedThreshold`. Orb kebal terhadap kontak musuh, tapi tidak terhadap proyektil, hazard, dan jurang.

### Transform

- Biped → Orb: bisa jika `transformDelay` (0,3 s) habis; momentum terbawa. Di udara otomatis masuk mode bidik (air shot).
- Orb → Biped: gagal jika laju > `transformMinSpeed` (35 px/s) atau tidak ada ruang berdiri. Posisi dihitung dari titik kontak bawah, dengan pencarian geser horizontal hingga `transformHorizontalSearch` (6 px). Kegagalan memberi outline merah dan teks selama `transformFeedbackTime`.

### Kombo

`Enemy.defeat` menambah `player.combo` jika pemain Orb. Kombo di-reset setelah Orb berhenti atau berada di tanah di bawah ambang selama `comboGroundTime` (0,5 s). HUD menampilkan `COMBO xN`.

### Kematian dan respawn

`PlayScene` berlangganan `player:died`, menjalankan efek, menunggu `CONFIG.death.respawnDelay`, lalu `respawn()`: ke checkpoint terakhir dengan mode saat checkpoint diaktifkan, atau ke `PlayerStart` sebagai Biped. God mode (F3) mengabaikan semua kematian kecuali `fall`.

**Void:** area di bawah peta (`ty >= size.h`) dianggap kosong oleh `Level.getTile`, jadi tidak ada yang bisa dipijak di sana; pemain yang melewati `pixelHeight + tileSize` mati dengan `cause: "fall"`. Sisi kiri, kanan, dan atas tetap solid. Jurang yang dasarnya adalah tile solid (mis. jurang pertama Level 01) tetap aman.

**Remuk:** `PlayScene.penetrationInto` menghitung kedalaman tembus ke tile solid: untuk Biped overlap AABB terkecil, untuk Orb penetrasi lingkaran (bukan kotak pembatas). Kontak di bawah `CONFIG.physics.crushTolerance` (0,25 px) dianggap kontak biasa.

### Menu dan progres

- `SaveData.js`: progres disimpan di `localStorage` (kunci `CONFIG.menu.saveKey`, versi 1): level tertinggi yang terbuka, level terakhir dimainkan (target Continue), dan id chip per level yang selesai. Storage disuntikkan lewat konstruktor sehingga bisa dites tanpa browser. Save rusak, asing, atau di luar rentang diabaikan; bila `localStorage` melempar error (mode privat, kuota) progres tetap berjalan di memori selama halaman terbuka.
- Aturan: memulai level membuatnya terbuka dan menjadi target Continue; menyelesaikan level membuka berikutnya, menggabungkan chip (tidak pernah berkurang), dan memindahkan Continue ke level berikutnya.
- Chip hanya disimpan saat level **selesai**, bukan saat dikumpulkan.
- `CONFIG.menu.unlockAllLevels = true` membuka semua level di Level Select (saklar pengembangan; default `false`).
- `MenuScene` dan `LevelSelectScene` digambar di canvas, tanpa DOM. Mouse: hover memilih, klik mengonfirmasi (hover hanya aktif setelah mouse bergerak). `LevelSelectScene` menggulir bila level lebih banyak dari `CONFIG.menu.visibleLevels`. Level terkunci menampilkan "LOCKED" dan umpan balik merah bila dipilih.
- **Credits:** `CreditsScene` menampilkan kartu per orang (foto, nama, NRP) dari daftar `CREDITS` di `js/credits.js`. Jumlah orang tidak dibatasi: `CONFIG.credits.perPage` (3) orang per halaman, sisanya berpindah halaman dengan A/D atau panah, atau klik tombol `<` `>`. Foto dimuat lewat `Image` dari path relatif ke `index.html`, dipotong ke rasio 84:108 tanpa peregangan (`coverRect`); bila `photo` bernilai `null`, file hilang, atau belum selesai dimuat, ditampilkan siluet dengan inisial. Nama dan NRP yang panjang diperkecil otomatis (`fitFontSize`, 12→8 px). Esc, Enter, atau klik BACK kembali ke menu.
- `LevelCatalog.js` mengimpor modul level hanya untuk membaca `meta.name` dan menghitung `Collectible`; kegagalan satu level tidak merusak menu.

### Panel tuning (F6)

Overlay DOM yang mengubah nilai `CONFIG` saat game berjalan.

- `TuningModel.js`: `TUNING_SCHEMA` (daftar nilai, rentang, langkah), `TuningModel` (get/set dengan clamp dan snap, reset, `derived()` untuk tinggi dan jarak lompat, `warnings()`, `toSnippet()`). Tanpa DOM, diuji di Node.
- `TuningPanel.js`: membangun slider dari schema, tombol "Salin nilai" (Clipboard API dengan fallback `execCommand`), "Reset semua", dan tombol ↺ per baris. Dibuat di `unitb-bootstrap.js`; F6 ditangani di sana, jadi aktif di semua scene.
- "Salin nilai" menghasilkan potongan `biped: {...}`, `physics: {...}`, `orb: {...}` untuk ditempel ke `settings.js`; nilai yang berubah diberi komentar `// default N`.
- Nilai tidak disimpan antar sesi; muat ulang halaman mengembalikan default dari `settings.js`.
- Menambah nilai baru: lihat `ADDING_CONTENT.md`, bagian 6.

### Harness simulasi headless

`tests/harness.mjs` menjalankan `PlayScene` yang **sungguhan** (Level, Player, entity, EventBus, Time, Camera, dan `Input` asli) dengan input terskrip, tanpa browser: `createSim(levelIndex)`, `step/run/seconds`, `walkTo`, `hop` (lari dan lompat), `interact`, `transform`, `shoot(dragX, dragY)`, dan `findShot(target)` yang mencari tembakan lewat `stepOrb`. Dipakai untuk membuktikan Level 3 bisa diselesaikan (`level03.test.mjs`) dan mereproduksi bug gameplay (`phase7.test.mjs`).

### Objek dan musuh

| Kelas | Perilaku |
|---|---|
| `Roller` | Patroli bolak-balik; berbalik di dinding atau batas `range` (tile) |
| `Spiker` | Patroli lambat; hanya Orb cepat yang bisa mengalahkannya |
| `Turret` | Diam; menembak `Projectile` ke pemain tiap `interval` detik |
| `Projectile` | Membunuh Biped dan Orb |
| `Lever` | Hanya Biped (tombol E); membuka `Door` target |
| `Door` | Tile solid selama tertutup; 2 tile tinggi secara default |
| `ImpactButton` | Aktif jika dihantam Orb di atas ambang serang; membuka `Door` target |
| `BreakablePanel` | Hancur jika ditabrak Orb di atas ambang serang |
| `Crate` | Didorong Biped (E + arah) |
| `Bumper` | Memantulkan Orb |
| `LaserGrid` | Siklus `onTime`/`offTime`; membunuh kedua mode |
| `Checkpoint` | Menyimpan posisi dan mode |
| `Goal` | Memicu `goal:reached` |
| `Collectible` | Chip Data; dihitung HUD |
| `Terminal` | Menampilkan teks petunjuk saat pemain dekat |
| `Hopper` | Melompat berkala; mengejar pemain yang dekat |
| `Drone` | Terbang patroli sambil naik-turun; mengabaikan tile |
| `Charger` | Patroli; melihat pemain, berkedip (windup), lalu menerjang |
| `Brute` | Berlapis baja; butuh `hp` hantaman Orb cepat, tiap hantaman memantulkan Orb |
| `SawBlade` | Gergaji di rel (`axis`, `range`, `speed`, `phase`); membunuh kedua mode |
| `JumpPad` | Melontarkan Biped ke atas dan memantulkan Orb yang jatuh (`power`) |
| `WindZone` | Area gaya (`fx`, `fy` px/s²); `fy` negatif = hembusan ke atas |
| `CrumblePlatform` | Platform solid yang runtuh setelah diinjak lalu kembali (`isSolid()`) |
| `Teleporter` | Portal berpasangan lewat `target`; kecepatan dipertahankan |

### Aset prosedural

- `Sprites.js`: `Sprites.get(name, frame)` mengembalikan canvas ter-cache atau `null` bila canvas tidak tersedia (mis. di Node). Semua sprite digambar dengan bentuk geometri dari palet `CONFIG.theme.warehouse`. Pemanggil selalu punya fallback gambar sederhana bila `null`.
- Audio: lihat bagian "Sistem Suara" di bawah.
- `Particles.js`: `emitBurst`, `emitTrail`, batas `CONFIG.particles.maxCount`.
- `Hud.js`: mode, kombo, jumlah chip, dan teks terminal.

### Sistem Suara

Semua suara disintesis (Web Audio), tanpa file audio. Pemisahan tugas:

| Modul | Tugas |
|---|---|
| `audioConfig.js` | Semua angka: channel mixer, jarak suara, rute musik, langkah kaki, cue pemain. Digabung ke `CONFIG.audio`. |
| `audioDefs.js` | Resep SFX dan UI sebagai data (`SOUNDS`), beserta channel, cooldown, jitter, prioritas. |
| `musicDefs.js` | Lagu sebagai data (`TRACKS`, `VOICES`, `DRUMS`, `SCALES`): pola per bar, progresi akor. |
| `audioEvents.js` | Tabel event bus ke suara (`EVENT_SOUNDS`) dan ke musik (`MUSIC_EVENTS`). |
| `audioEntities.js` | Tabel tipe entity ke cue suara (`ENTITY_CUES`): edge, state, pulse, travel, settle. |
| `Synth.js` | Render satu voice (tone/noise) ke node. Tanpa state game. |
| `Audio.js` | Mesin: graf `voice -> channel (music/sfx/ui/ambient) -> master`, volume, mute, cooldown, batas voice, suara posisional (gain + pan dari jarak ke `listener`). |
| `MusicPlayer.js` | Scheduler musik (lookahead di jam audio), crossfade antar lagu, duck + lowpass. |
| `AudioDirector.js` | Menghubungkan tabel `audioEvents.js` ke bus. Tidak punya logika suara sendiri. |
| `PlayerAudio.js`, `Footsteps.js` | Suara dari state pemain: lompat, mendarat, langkah per permukaan, dash, slam, glide, bidik, kombo, perisai. |
| `EntityAudio.js` | Mengamati entity level dan proyektil, lalu memainkan suara dari `ENTITY_CUES`. Kode entity tidak tahu soal audio. |

Alur: scene memancarkan event (`ui:move`, `scene:changed`, `level:loaded`, ...), `AudioDirector` memetakannya, `Audio.play(nama, opsi)` memainkan. `Game.setScene` memancarkan `scene:changed` dengan `scene.sceneId`; `Game.frame` memanggil `audio.update()` untuk scheduler musik. Musik dipilih dari `sceneTracks` (menu, kredit, menang, kalah) atau `themeTracks` (dari `meta.theme` level, lewat `level:loaded`). Pause meredam musik (`duck`). Volume master (`-` `=`), mute (`M`), musik on/off (`N`) disimpan di localStorage; level tiap channel diubah lewat `Audio.setChannelVolume`.

## 7. Daftar Event EventBus

| Event | Payload | Pemancar | Pelanggan |
|---|---|---|---|
| `scene:entered` | `{ scene: "play" }` | `PlayScene.enter` | - |
| `mode:changed` | `{ mode: "orb", airShot }` atau `{ mode: "biped" }` | `Player` | `Audio`, `PlayScene` |
| `orb:launched` | `{ vx, vy }` | `PlayScene` | `Audio` |
| `orb:impact` | `{ speed }` | `PlayScene` | `Audio` |
| `player:died` | `{ cause, respawned, ... }` | `PlayScene`, `Player`, `Projectile`, `Roller`, `Spiker`, `Turret`, `LaserGrid` | `PlayScene`, `Audio` |
| `player:died:accepted` | `{ cause, respawnDelay }` | `PlayScene.handleDeath` | - |
| `enemy:defeated` | `{ type, enemy }` | `Enemy.defeat` | `PlayScene`, `Audio` |
| `lever:changed` | `{ id, target, active }` | `Lever` | `Audio` |
| `impact-button:activated` | `{ id, target }` | `ImpactButton` | `Audio` |
| `panel:broken` | `{ id }` | `BreakablePanel` | `PlayScene`, `Audio` |
| `checkpoint:activated` | `{ id, mode }` | `Checkpoint` | `PlayScene`, `Audio` |
| `collectible:collected` | `{ id }` | `Collectible` | `Hud`, `PlayScene`, `Audio` |
| `goal:reached` | `{ id }` | `Goal` | `PlayScene`, `Audio` |
| `enemy:hit` | `{ type, enemy, hp }` | `Brute` | `PlayEffects`, `Audio` |
| `pad:bounced` | `{ id }` | `JumpPad` | `PlayEffects`, `Audio` |
| `teleport:used` | `{ id, target }` | `Teleporter` | `PlayEffects`, `Audio` |
| `crumble:started` / `crumble:fell` | `{ id }` / `{ id, at }` | `CrumblePlatform` | `Audio` / `PlayEffects`, `Audio` |
| `bumper:bounced` | `{ id }` | `Bumper` | `Audio` |
| `player:died:accepted` | `{ cause, respawnDelay }` | `PlayScene` | `PlayScene`, `Audio` |
| `player:respawned` | `{}` | `PlayScene` | `Audio` |
| `scene:changed` | `{ scene }` (`scene.sceneId`) | `Game.setScene` | `Audio` |
| `level:loaded` | `{ index, theme }` | `PlayScene` | `Audio` |
| `ui:move`, `ui:confirm`, `ui:back`, `ui:deny`, `ui:page`, `ui:pause`, `ui:resume`, `ui:warn`, `ui:reset`, `ui:start` | `{}` | scene menu (`cue()` di `ui.js`) | `Audio` |

Nilai `cause` pada `player:died`: `enemy`, `projectile`, `hazard`, `fall`, `crush`.

## 8. Format Level

Sumber: `assets/data/levels/level_XX.json`. Runtime: `js/level_XX.js` (`export default {...}`) hasil `scripts/build-level-modules.mjs`, dibuat karena sebagian hosting menolak request `.json` (HTTP 403). Tes memastikan keduanya sinkron.

```json
{
  "meta": { "id": "level_01", "name": "Gudang Servis", "version": 1, "tileSize": 16 },
  "size": { "w": 120, "h": 30 },
  "tiles": {
    "legend": { "#": "solid", "^": "spike", "~": "electric", ".": "empty" },
    "rows": ["....", "...."]
  },
  "entities": [
    { "type": "PlayerStart", "x": 48, "y": 384 },
    { "type": "Lever", "id": "lv1", "x": 1072, "y": 384, "props": { "target": "door1" } }
  ]
}
```

**Koordinat entity dalam piksel, bukan tile** (tile 16 px). Untuk sebagian besar entity, `y` adalah garis dasar (kaki) dan kelas menggesernya ke atas sebesar tingginya; pengecualian: `Bumper` dan `Collectible` memakai `(x, y)` sebagai pusat, dan `LaserGrid` memakai pojok kiri atas.

`Level.validate` memeriksa: objek level, `meta.id` dan `meta.name`, `size.w` dan `size.h` integer, `tiles.legend` dan `tiles.rows`, jumlah dan panjang baris, tiap simbol ada di legend, tipe tile termasuk `empty`/`solid`/`spike`/`electric`, dan `entities` berupa array. Pemeriksaan lain terjadi di tempat lain:

| Pemeriksaan | Lokasi | Pesan |
|---|---|---|
| Tipe entity tidak dikenal | Konstruktor `Level` | `unknown entity type 'X'` |
| `target` menunjuk id yang tidak ada | `Level.validateEntityTargets` | `target id 'X' was not found` |
| Tidak ada `PlayerStart` | `PlayScene.reloadLevel` | `no PlayerStart entity was found` |

`validateEntityTargets` hanya melihat entity yang punya properti `target`; kelas harus menyimpan `this.id` dan `this.target` sendiri (mis. `Lever`, `ImpactButton`).

## 9. Tabel Aturan Kematian

| Penyebab | Biped | Orb | Implementasi |
|---|---|---|---|
| Sentuh musuh | Mati | Kebal; musuh kalah jika laju Orb ≥ ambang serang | `Roller`, `Spiker`, `Turret` |
| Proyektil | Mati | Mati | `Projectile` |
| Laser | Mati | Mati | `LaserGrid` |
| Tile spike atau listrik | Mati | Mati | `PlayScene.checkTileHazards` |
| Jatuh keluar level | Mati | Mati | `PlayScene.update` |
| Tembus lebih dari `crushTolerance` ke tile solid | Mati | Mati | `PlayScene.checkTileHazards` (cause `crush`) |

Belum ada platform bergerak, jadi remuk hanya terjadi bila pemain berada di dalam tile solid. Tile listrik berpola on/off dengan siklus 1,2 s (aktif 0,8 s), dihitung di `Level.update`.

## 10. Keputusan dan Asumsi

- Ukuran tile dari `meta.tileSize`, dengan fallback `CONFIG.physics.tileSize`.
- `PlayerStart.y` adalah lantai; konstruktor `Player` menggesernya ke atas setinggi Biped.
- Simulasi memakai float; pembulatan hanya saat render.
- Vektor bidik dihitung di ruang layar internal agar kamera yang bergerak saat slow-mo tidak memengaruhi arah.
- Gravitasi dipisah: `physics.gravity` (Biped, peti, partikel, musuh) dan `orb.gravity` (Orb). Keduanya 600 secara default.
- Struktur `js/` datar dan level dimuat sebagai modul JS adalah keputusan pasca-Fase 5 agar level bisa dimuat tanpa `fetch` JSON.
- `physics`, `biped`, `orb` di `CONFIG` tidak dibekukan demi panel tuning (keputusan Fase 6).
- Panel tuning tidak menyimpan nilai ke `localStorage`; nilai final disalin manual ke `settings.js`.
- Enemy menyimpan `id` hanya jika kelasnya melakukannya; `Roller`, `Spiker`, dan `Turret` tidak, jadi id pada data level mereka diabaikan (cari lewat `type`).
- Panel rapuh dinilai dari kecepatan Orb **sebelum** pantulan (`player.lastImpactSpeed`, diisi `stepOrb` sebagai `impactSpeed`) dengan margin kontak `CONFIG.objects.breakContactMargin`, karena panel solid sehingga fisika Orb memantulkannya lebih dulu.
- Progres disimpan di `localStorage`, bukan file; "salin nilai" panel tuning tetap manual.
- Continue memuat awal level terakhir (bukan checkpoint di tengah level).

## 11. Masalah yang Diketahui

Tidak sesuai atau belum ada dibanding `SPEC.md`:

- **Menambah musuh atau objek butuh dua pendaftaran** (`registry.js` dan `UPDATERS`). Tipe yang hanya di registry dibuat dan digambar tetapi tidak di-update.
- Belum ada panel tuning untuk nilai selain `physics`, `biped`, `orb` (mis. musuh, kamera).
- Belum ada step frame dan pemilih level di overlay debug (Level Select ada di menu utama).
- Belum ada conveyor, platform bergerak, musuh Shielder/Crusher/Hover/Warden/Rebooter, dan musik.
- `GameOverScene` hanya dipakai untuk `won: true` (layar "LEVEL COMPLETE" setelah level terakhir, lalu ke menu utama). Tidak ada jalur "GAME OVER" karena belum ada sistem nyawa.
- `Crate` didorong per satu tile: Biped di tanah, menempel pada sisinya, tahan E + arah.
- Menu belum punya opsi hapus save atau game baru saat sudah ada progres (gunakan Level Select untuk level 1), dan tidak ada pengaturan volume.
- Isi `js/credits.js` dan foto di `assets/images/credits/` masih **placeholder** ("NAMA ANGGOTA 1/2", NRP 000...); harus diganti dengan data asli.
- `level_02` belum diuji ulang end-to-end setelah perbaikan panel dan void; panelnya sebelumnya tidak mungkin pecah lewat gameplay.
- Turret hanya membidik posisi pemain saat menembak (tanpa prediksi), sehingga pemain yang terus bergerak hampir selalu lolos; ancamannya nyata terutama bagi Orb yang diam.
- `Level.validate` tidak memeriksa tipe entity atau `PlayerStart`; itu terjadi belakangan (bagian 8).
- `level_02.json` tidak punya `meta.version` dan `meta.tileSize` (fallback 16 dipakai), dan bernama "Conveyor Gauntlet" padahal conveyor belum ada.
- Tes tunneling dan prediksi mencakup kasus terpilih, bukan semua orientasi dan kecepatan.

## 12. Riwayat Perubahan

- **Fase 1:** bootstrap HTML/Canvas, game loop fixed-step, scene manager, input, kamera, RNG, EventBus, renderer dasar, menu.
- **Fase 2:** level JSON dan validator, tipe tile, tabrakan AABB, coyote time, jump buffer, lompat variabel, reload level.
- **Fase 3:** mode Orb, bidikan slingshot, slow-mo bidik, prediksi, pantulan, sub-stepping, transform, air shot, hit-stop, screen shake. Perbaikan bug tabrakan (ghost collision, sleep state, tunneling di sudut) dan skema bidik relatif anchor.
- **Fase 4:** registry, Roller, Spiker, Turret, Projectile, Lever, Door, Crate, ImpactButton, BreakablePanel, Bumper, LaserGrid, Checkpoint, Goal, Collectible; kematian dan respawn; kombo.
- **Fase 5:** `Sprites`, `Audio`, `Particles`, `Hud`, `Terminal`, latar parallax, `PauseScene`, `GameOverScene`, `level_01` (120×30, 10 bagian), `level_02`.
- **Restruktur:** semua modul dipindah ke `js/` datar; level dimuat sebagai modul JS hasil generator.
- **Fase 6:** `DebugOverlay` (F1–F4), progres multi-level, panel tuning F6 (`TuningModel`, `TuningPanel`), tes `tuning.test.mjs`, penulisan ulang dokumen ini, dan `ADDING_CONTENT.md`.
- **Credits:** tombol CREDITS di menu utama, `CreditsScene`, data `credits.js` (2 orang, bisa bertambah), tes `credits.test.mjs`.
- **Fase 7:** perbaikan jatuh ke void (di bawah peta kini kosong), `BreakablePanel` yang kini bisa dipecahkan lewat fisika nyata, deteksi remuk berbasis penetrasi lingkaran (sebelumnya Orb yang menggelinding bisa mati "remuk"), tombol R di pause memulai level yang benar. Menu utama (Continue, Level Select), `SaveData`, `level_03` "Ruang Kontrol", harness simulasi headless, tes `phase7` dan `level03`.

### Bagian yang Tidak Bisa Dipastikan

- Belum ada bukti uji di browser sungguhan (Chrome/Firefox) untuk mouse, keyboard, audio, panel tuning, dan tampilan menu. Panel tuning diuji dengan DOM tiruan, menu dengan konteks canvas tiruan, dan Level 3 dengan simulasi headless; tampilan visualnya belum pernah dilihat.
- Level 3 terbukti **bisa diselesaikan** oleh skrip (urutan lengkap sampai Goal, termasuk ketiga chip). Itu belum membuktikan level itu **enak dan adil** bagi manusia, terutama bidikan ke tombol hantaman (jendela sudut sekitar 12°) dan lompatan jurang 4 tile.
- Kenyamanan game feel dan kelayakan Level 01 dari awal sampai akhir oleh manusia belum diverifikasi; celah 6 tile (96 px) di Level 01 hampir sama dengan jarak lompat datar default Biped (≈95 px); lebar badan 12 px memberi sedikit margin, tetapi perlu dites manual.
- Bagian "Orb" di atas diwarisi dari dokumen sebelumnya dan dicocokkan dengan nilai di `settings.js`; algoritma tabrakan diuji oleh `tests/physics.test.mjs`, tetapi belum dibaca baris demi baris ulang.


## 11. Modul hasil refactor (ringkas)

| Modul | Tugas |
|---|---|
| `palette.js` | Semua warna. Tidak ada hex/rgba di file lain. |
| `strings.js` | Semua teks pemain (`TEXT`). |
| `settings.js`, `settings.view.js` | `CONFIG`: gameplay (`settings.js`) dan tampilan: UI, efek, tema, debug (`settings.view.js`). |
| `geometry.js`, `draw.js` | Helper tumpang-tindih dan gambar sprite/fallback. |
| `spriteDefs.js`, `Sprites.js` | Tabel sprite deklaratif dan cache. |
| `Enemy.js` | Basis musuh: `resolvePlayerContact`, `spriteBase`. |
| `EntityUpdater.js` | Tabel `UPDATERS` per tipe entity (tambah tipe = tambah satu entri). |
| `PlayScene.js` | Orkestrator; dibantu `PlayEffects`, `TileHazards`, `OrbAim`, `PlayRenderer`, `PlayerView`. |
| `scenes.js`, `ui.js` | Navigasi scene lazy dan helper menu bersama. |
| `audioDefs.js`, `Audio.js` | Resep suara sebagai data dan mesin WebAudio. |
| `tuningSchema.js`, `PlayerTransform.js` | Skema panel F6 dan logika transform pemain. |
| `css/theme.css` | Semua warna CSS. |
