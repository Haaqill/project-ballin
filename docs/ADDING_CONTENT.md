# Menambah Konten

Panduan ini menjelaskan cara menambah musuh, objek, tile, level, sprite, suara, dan nilai tuning. Semua langkah mengikuti kode saat ini. Gambaran sistem ada di [`ARCHITECTURE.md`](./ARCHITECTURE.md).

> **Penting.** Mendaftarkan tipe di `registry.js` hanya membuatnya **dibuat dan digambar**. Agar ia **di-update tiap frame**, tambahkan juga satu entri di tabel `UPDATERS` (`js/EntityUpdater.js`).

Semua file JavaScript diletakkan langsung di `js/` (tanpa subfolder). Saat menambah file, impor dengan path relatif seperti `./Nama.js`.

## Ringkasan: file yang disentuh per jenis konten

| Konten | File yang diubah atau dibuat |
|---|---|
| Musuh baru | `js/NamaMusuh.js`, `js/registry.js`, `js/EntityUpdater.js`, `js/settings.js`, `js/spriteDefs.js` (opsional) |
| Objek level baru | `js/NamaObjek.js`, `js/registry.js`, `js/EntityUpdater.js`, `js/settings.js`, `js/spriteDefs.js` (opsional) |
| Tile baru | `js/TileTypes.js`, `js/Level.js`, `js/TileHazards.js` (jika hazard), `js/spriteDefs.js` (opsional) |
| Level baru | `assets/data/levels/level_NN.json`, hasil generator, `js/settings.js`, `tests/phase6.test.mjs` |
| Sprite baru | `js/spriteDefs.js` |
| Suara baru | `js/audioDefs.js` (resep), `js/audioEvents.js` atau `js/audioEntities.js` (pemicu) |
| Lagu baru | `js/musicDefs.js` + rute di `js/audioConfig.js` |
| Nilai tuning baru | `js/settings.js`, `js/TuningModel.js` |
| Orang di Credits | `js/credits.js`, foto di `assets/images/credits/` |

## 1. Musuh baru

Contoh: `Crawler`, musuh yang berpatroli seperti `Roller` tetapi lebih lambat.

### Langkah 1: nilai di `settings.js`

Tambahkan ke section `enemy` (section ini dibekukan, jadi tambahkan di definisinya, bukan lewat kode):

```js
crawlerWidth: 14,
crawlerHeight: 8,
crawlerSpeed: 30,
```

### Langkah 2: buat `js/Crawler.js`

```js
import { CONFIG } from "./settings.js";
import { Enemy } from "./Enemy.js";
import { moveAabb } from "./collision.js";
import { Sprites } from "./Sprites.js";

export class Crawler extends Enemy {
  constructor({ id, x, y, props = {} }) {
    super({
      x,
      y: y - CONFIG.enemy.crawlerHeight, // data level memberi y = lantai
      width: CONFIG.enemy.crawlerWidth,
      height: CONFIG.enemy.crawlerHeight,
      type: "Crawler",
      props,
    });
    this.id = id; // hanya perlu jika entity lain menunjuknya lewat target
    this.direction = props.direction === -1 ? -1 : 1;
    this.startX = this.x;
    this.range = (props.range ?? 4) * CONFIG.physics.tileSize; // props.range dalam tile
  }

  update(dt, level, player, bus) {
    if (this.dead) return;
    const next = moveAabb(
      this,
      this.direction * CONFIG.enemy.crawlerSpeed * dt,
      CONFIG.physics.gravity * dt * 0.1,
      level,
    );
    this.x = next.x;
    this.y = next.y;
    if (next.wallLeft || next.wallRight) this.direction *= -1;
    if (Math.abs(this.x - this.startX) >= this.range / 2) this.direction *= -1;

    if (!this.overlapsPlayer(player)) return;
    if (player.mode === "orb" && Math.hypot(player.vx, player.vy) >= CONFIG.orb.attackSpeedThreshold) {
      this.defeat(bus, player); // memancarkan enemy:defeated dan menambah kombo
    } else if (player.mode === "biped") {
      bus.emit("player:died", { cause: "enemy", respawned: false, enemy: this });
    }
  }

  render(ctx) {
    const sprite = Sprites.get(this.dead ? "crawler_dead" : "crawler_active");
    if (sprite) {
      ctx.drawImage(sprite, Math.round(this.x), Math.round(this.y));
      return;
    }
    super.render(ctx); // kotak merah dari Enemy bila sprite belum ada
  }
}
```

Aturan dari `Enemy`:

- Kelas dasar sudah menyediakan `overlapsPlayer(player)` (menangani lingkaran Orb dan kotak Biped), `defeat(bus, player)`, dan properti `dead`.
- Orb kebal terhadap kontak, jadi **jangan** memancarkan `player:died` untuk Orb. Proyektil dan hazard lain memang membunuh Orb (lihat `Projectile.js`).
- Ambang serang selalu dibaca dari `CONFIG.orb.attackSpeedThreshold`, jangan ditulis angka.

### Langkah 3: daftarkan di `js/registry.js`

```js
import { Crawler } from "./Crawler.js";
// ...
export const ENTITY_REGISTRY = Object.freeze({
  Roller,
  Crawler,   // <- tambahkan
  Spiker,
  // ...
});
```

Nama kunci harus sama persis dengan `type` di JSON level.

### Langkah 4: hubungkan di `js/EntityUpdater.js`

Tambahkan satu entri ke `UPDATERS`. Musuh dengan `update(dt, level, player, bus)` cukup memakai `enemyUpdate`:

```js
Crawler: enemyUpdate,
```

Jika butuh argumen lain, tulis fungsi `(entity, ctx)` sendiri (`ctx = { dt, level, player, game, scene }`).

### Langkah 5: sprite (opsional)

Lihat bagian 5. Tanpa sprite, `render` jatuh ke kotak fallback.

### Langkah 6: pakai di level

```json
{ "type": "Crawler", "id": "crawler_1", "x": 320, "y": 384, "props": { "range": 5, "direction": -1 } }
```

Jalankan generator (bagian 4) setelah mengubah JSON.

### Checklist musuh

- [ ] Kelas mewarisi `Enemy` dan mengisi `type`.
- [ ] Biped mati saat menyentuh; Orb kebal; Orb di atas ambang serang mengalahkannya.
- [ ] Terdaftar di `registry.js` **dan** punya entri di `UPDATERS`.
- [ ] Semua angka di `settings.js`.
- [ ] `render` punya fallback bila `Sprites.get(...)` mengembalikan `null`.
- [ ] Ditambahkan ke satu level dan dimainkan.
- [ ] `ARCHITECTURE.md` bagian 6 (tabel objek dan musuh) diperbarui.

## 2. Objek level baru (tuas, tombol, pintu, dan sejenisnya)

Pola sama dengan musuh, tetapi mewarisi `Entity` dan tidak memakai `defeat`. Contoh acuan di kode: `Lever.js` (dipicu pemain, membuka pintu), `ImpactButton.js` (dipicu Orb cepat), `Checkpoint.js`.

### Sistem `id` dan `target`

Objek saling terhubung lewat `id` di data level:

```json
{ "type": "Lever", "id": "lv1", "x": 1072, "y": 384, "props": { "target": "door1" } },
{ "type": "Door",  "id": "door1", "x": 1152, "y": 384 }
```

Agar tervalidasi dan berfungsi, kelas harus:

1. menyimpan `this.id = id;` dan, jika ia pemicu, `this.target = props.target;`;
2. mencari target di `level.dynamicEntities` (`find((e) => e.id === this.target && e.type === "Door")`).

`Level.validateEntityTargets` melempar `target id 'X' was not found` bila `target` menunjuk id yang tidak ada. Pemeriksaan ini hanya berlaku untuk entity yang punya properti `target`.

### Konvensi koordinat

`x` dan `y` di JSON dalam **piksel**. Umumnya `y` adalah lantai dan konstruktor menggesernya ke atas setinggi objek (`y: y - tinggi`). Pengecualian: `Bumper` dan `Collectible` memakai pusat, `LaserGrid` memakai pojok kiri atas. Ikuti salah satu pola yang ada dan catat di komentar konstruktor.

### Langkah

1. Buat `js/NamaObjek.js` dan tambahkan ukuran ke section `objects` di `settings.js`.
2. Daftarkan di `registry.js`.
3. Tambahkan entri di `UPDATERS` (`js/EntityUpdater.js`). Objek yang hanya butuh pemain dan bus cukup memakai `playerBus`.
4. Jika objek memengaruhi tabrakan (seperti `Door`, `Crate`, `BreakablePanel`), `Level.getTile` perlu tahu tipenya; saat ini ia memeriksa ketiga tipe itu secara eksplisit.
5. Jika perlu suara atau efek, pancarkan event baru dan tambahkan pelanggan (bagian 6 dan daftar event di `ARCHITECTURE.md`).

Props yang dibaca kelas saat ini: `Roller` (`range`, `direction`), `Spiker` (`direction`), `Turret` (`interval`, `initialDelay`), `Lever` dan `ImpactButton` (`target`), `Door` (`widthTiles`, `heightTiles`, `open`), `Bumper` (`strength`), `LaserGrid` (`widthTiles`, `heightTiles`, `onTime`, `offTime`, `active`), `Terminal` (`text`), `BreakablePanel` (`heightTiles`), `Hopper` (`range`, `direction`, `interval`, `initialDelay`), `Drone` (`range`, `direction`, `speed`, `phase`; x,y = pusat melayang), `Charger` (`range`, `direction`), `Brute` (`hp`, `range`, `direction`), `SawBlade` (`axis`, `range`, `speed`, `phase`, `radius`; x,y = awal rel), `JumpPad` (`power`), `WindZone` (`widthTiles`, `heightTiles`, `fx`, `fy`; pojok kiri atas), `CrumblePlatform` (`widthTiles`, `delay`, `respawn`; pojok kiri atas), `Teleporter` (`target` = id pasangan).

**Tema stage.** Isi `meta.theme` di JSON level dengan `warehouse`, `foundry`, `cryo`, `neon`, atau `overdrive` (didefinisikan di `theme` pada `settings.view.js`; warna di `palette.js`). Tema yang tidak dikenal jatuh ke `playView.defaultTheme`.

**Tile dinamis padat.** Entity yang punya metode `isSolid()` diperlakukan sebagai tile solid oleh `Level.getTile` (contoh: `CrumblePlatform`).

### Checklist objek

- [ ] `id` (dan `target`) disimpan jika objek bagian dari rangkaian.
- [ ] Mode yang boleh berinteraksi dicek (Biped untuk tuas; Orb di atas ambang serang untuk tombol hantaman).
- [ ] Terdaftar di registry dan di `UPDATERS`.
- [ ] Event dipancarkan lewat `bus`, bukan referensi langsung ke sistem lain.
- [ ] Diuji dengan target yang tidak ada: pesan error muncul di layar.

## 3. Tile baru

Saat ini ada empat tipe: `empty`, `solid`, `spike`, `electric`. Menambah tipe baru menyentuh beberapa tempat karena tipe tile belum sepenuhnya berbasis data:

1. **`js/TileTypes.js`**: tambahkan `namaTile: Object.freeze({ solid, hazard, oneWay })`.
2. **`js/Level.js`**: tambahkan nama ke `allowedTypes` di `validate`, atau level yang memakainya akan ditolak dengan `unknown tile type`.
3. **Perilaku**:
   - Tabrakan hanya menganggap tile bernama persis `"solid"` sebagai padat (`collision.js`). Tipe padat baru perlu penyesuaian di sana dan di `Level.getTile`.
   - Hazard: `findTileDeath` (`TileHazards.js`) hanya mematikan pemain untuk `"spike"` dan `"electric"`. Tambahkan nama baru ke kondisi itu.
   - Tile di bawah baris terakhir peta tidak ada: `Level.getTile` mengembalikan `"empty"` untuk `ty >= size.h` (void). Jangan mengandalkan dasar peta sebagai lantai.
4. **Tampilan**: `Level.render` mencari sprite `tile_<nama>`; jika `null`, ia menggambar fallback hanya untuk `solid`, `spike`, dan `electric`. Tile baru tanpa sprite tidak akan terlihat.
5. **Legenda level**: pasangkan simbol ke nama di `tiles.legend`, mis. `"=": "namaTile"`.

### Checklist tile

- [ ] Ditambahkan di `TileTypes.js`, `Level.allowedTypes`, dan (jika hazard atau padat) `TileHazards.js`/`collision.js`.
- [ ] Ada sprite `tile_<nama>` di `spriteDefs.js`.
- [ ] Level uji memakai tile itu, dan kematian atau tabrakannya diverifikasi untuk Biped **dan** Orb.

## 4. Level baru

### Langkah

1. Buat `assets/data/levels/level_NN.json` (nomor dua digit; generator hanya mengambil `level_\d+.json`):

   ```json
   {
     "meta": { "id": "level_03", "name": "Nama Level", "version": 1, "tileSize": 16 },
     "size": { "w": 60, "h": 20 },
     "tiles": {
       "legend": { "#": "solid", "^": "spike", "~": "electric", ".": "empty" },
       "rows": ["...... tepat 60 karakter ......", "... tepat 20 baris ..."]
     },
     "entities": [
       { "type": "PlayerStart", "x": 32, "y": 284 }
     ]
   }
   ```

   Syarat: jumlah `rows` sama dengan `size.h`, panjang tiap baris sama dengan `size.w`, tiap simbol ada di `legend`, dan ada `PlayerStart` (hanya yang pertama dipakai).

2. Hasilkan modul runtime:

   ```bash
   node scripts/build-level-modules.mjs
   ```

   Ini menulis ulang **semua** `js/level_NN.js` dari JSON. Jangan edit file `js/level_NN.js` langsung; perubahannya akan hilang.

3. Daftarkan di `js/settings.js`:

   ```js
   levels: Object.freeze(["level_01.js", "level_02.js", "level_03.js"]),
   ```

   Urutan array adalah urutan progres; `goal:reached` memuat level berikutnya.

4. Perbarui `tests/phase6.test.mjs`: tes "CONFIG.levels lists the packaged level modules" membandingkan array dengan daftar tetap, dan akan gagal sampai daftarnya disesuaikan. Tambahkan juga waktu par di `CONFIG.run.parTimes` (`settings.view.js`). Tes sinkron JSON dan modul juga akan gagal bila kamu lupa menjalankan generator. Tes di `phase7.test.mjs` memastikan `CONFIG.levels` sama dengan file JSON di disk.

5. **Level Select dan Continue otomatis memuat level baru.** Menu membaca `meta.name` dan jumlah `Collectible` dari modul level; level terbuka berurutan setelah level sebelumnya selesai. Tidak ada kode menu yang perlu diubah. (Untuk mencoba semua level tanpa menamatkan yang sebelumnya, set `CONFIG.menu.unlockAllLevels = true` sementara.)

6. **Buktikan levelnya bisa diselesaikan** dengan harness simulasi (`tests/harness.mjs`), seperti `tests/level03.test.mjs`: skrip pemain menjalankan `PlayScene` sungguhan sampai `goal:reached`. Makro yang tersedia: `walkTo`, `hop` (lari dan lompat), `interact`, `transform`, `shoot(dragX, dragY)`, `findShot(target)`. Hindari mengubah posisi entity di tes bila bisa; jalankan level sebagaimana pemain memainkannya.

7. Jalankan `node --test`.

### Pesan error umum

| Pesan | Arti |
|---|---|
| `expected N rows, found M` | Jumlah baris `tiles.rows` tidak sama dengan `size.h` |
| `row Y has A columns, expected B` | Baris Y salah panjang |
| `row Y contains unknown tile symbol 'X'` | Simbol belum ada di `legend` |
| `unknown tile type 'X'` | Nilai di `legend` bukan tipe tile yang diizinkan |
| `unknown entity type 'X'` | `type` entity belum ada di `registry.js` |
| `target id 'X' was not found` | `props.target` menunjuk id yang tidak ada |
| `no PlayerStart entity was found` | Level tidak punya `PlayerStart` |

Error pemuatan ditampilkan di layar oleh `PlayScene` (properti `loadingError`).

### Catatan desain dari pengalaman Level 3

- **Jangkauan Biped (default):** lompat penuh ±56 px (3,5 tile) tinggi dan ±95 px (6 tile) datar. Gunakan langkah naik maksimal 3 tile dan celah maksimal 4 tile agar ada margin. Lihat angka terkini di panel tuning (F6).
- **Jurang tanpa dasar:** kosongkan semua tile ke bawah sampai baris terakhir peta; pemain yang jatuh melewati tepi bawah peta mati (`fall`). Jurang yang dasarnya tile solid adalah jurang aman.
- **Tombol hantaman dan panel rapuh** menilai kecepatan Orb **sebelum** pantulan: butuh sekitar `attackSpeedThreshold` (225 px/s) saat benturan. Perhitungkan gesekan gelinding (180 px/s²) pada jarak tembak.
- **Beri landasan di belakang panel dan tombol:** setelah panel pecah, Orb masih melaju 130–180 px. Jangan menaruh jurang atau hazard tepat di belakangnya, dan taruh checkpoint sebelum bagian itu.
- **Ukur jendela bidik.** Tombol yang hanya bisa dikenai oleh satu sudut sempit (< 5°) praktis mustahil bagi manusia. Taruh tombol di lantai pada jalur tembak mendatar (jendela sekitar 12° di Level 3) atau pakai `findShot` untuk menghitung lebar sudut yang berhasil.
- **Jangan menaruh pemain di area patroli musuh** saat mendarat setelah lompatan (Spiker berpatroli ±80 px dari posisi awal).
- `Crate` didorong per satu tile; beri ruang kosong di arah dorong. Jangan mengandalkan `id` pada `Roller`, `Spiker`, `Turret` (tidak disimpan).

### Prinsip desain level

Tunjukkan sebelum menguji, beri ruang gagal di awal, variasikan tempo, hindari rintangan yang butuh coba-coba buta. Saat menentukan lebar jurang atau tinggi platform, buka panel tuning (F6): bagian "Tinggi lompat penuh" dan "Jarak lompat datar" menunjukkan batas Biped dengan nilai saat ini (default: sekitar 56 px dan 95 px). Beri margin; jangan membuat celah tepat sepanjang jarak maksimum.

### Checklist level

- [ ] JSON valid, generator dijalankan, `js/level_NN.js` ikut di-commit.
- [ ] Terdaftar di `CONFIG.levels` dan tes `phase6` diperbarui.
- [ ] Ada `PlayerStart`, `Goal`, dan checkpoint sebelum bagian sulit.
- [ ] Ada tes harness yang menyelesaikan level dari awal sampai Goal (termasuk tiap Chip Data yang wajib dapat diraih).
- [ ] Dimainkan sampai selesai oleh manusia, termasuk semua Chip Data (tes harness belum menjamin level itu enak dimainkan).

## 5. Sprite baru

Sprite digambar dari tabel `SPRITE_DEFS` (`js/spriteDefs.js`); `Sprites.js` hanya cache dengan antarmuka `Sprites.get(nama, frame)`.

1. Tambahkan `nama_sprite: { size(), paint(ctx, w, h, frame) }` ke `SPRITE_DEFS`. Gunakan warna dari `CONFIG.theme.warehouse` atau `PALETTE`.
2. Jika ada animasi yang ingin dibuat saat startup, isi jumlah frame di `WARM_FRAMES` (`Sprites.js`).
3. Pemanggil harus menangani `null` (helper `blit` di `draw.js` mengembalikan status gambar).

Konvensi nama: `<objek>_<status>`, mis. `roller_active`, `roller_dead`, `lever_on`, `lever_off`, `tile_solid`.

## 6. Suara baru dan tuning baru

### Suara

Semua suara adalah data; `Audio.js` tidak perlu diubah.

1. Tambahkan resep di `SOUNDS` (`audioDefs.js`): `sfx([tone(...), noise(...)], { channel, cooldown, jitter, priority, gain, range })`. Pakai `ui(...)` untuk suara menu, `ambient(...)` untuk dengung berulang.
2. Pilih pemicu:
   - Event bus: tambahkan entri di `EVENT_SOUNDS` (`audioEvents.js`). Kembalikan nama suara, atau `{ sound, options }` (`at: {x,y}` untuk suara posisional).
   - Perubahan state entity tanpa event: tambahkan cue di `ENTITY_CUES` (`audioEntities.js`), tipe `edge`, `state`, `pulse`, `travel`, atau `settle`. Kode entity tidak disentuh.
   - Suara menu: `cue(this.game, "nama")` dari `ui.js`, lalu daftarkan `nama` di `UI_CUES` (`audioEvents.js`).
3. Suara baru butuh interaksi pengguna pertama sebelum terdengar (kebijakan autoplay); itu sudah ditangani oleh `unlock()`.

Entity baru dengan suara = satu entri di `ENTITY_CUES`. Permukaan langkah kaki baru = satu resep `stepXxx`, satu entri `steps.sounds`, dan pemetaan di `steps.themeSurface` atau `steps.entitySurface` (`audioConfig.js`).

### Musik

1. Tambahkan lagu di `TRACKS` (`musicDefs.js`): `bpm`, `root` (nada MIDI), `scale`, `progression` (derajat akor per bar), dan `layers`. Pola 16 langkah per bar: drum `x` `X` `g` `.`, nada berupa derajat tangga nada dipisah spasi dengan `.` untuk jeda.
2. Rute lagu di `audioConfig.js`: `music.themeTracks` (dari `meta.theme` level) atau `music.sceneTracks` (id scene). Lagu dengan `loop: false` berhenti di akhir.
3. Voice atau drum baru ditambahkan di `VOICES` atau `DRUMS`.

### Nilai tuning baru

1. Tambahkan nilai ke `settings.js`. Agar muncul di panel F6, ia harus berada di section **yang tidak dibekukan** (`physics`, `biped`, atau `orb`). Untuk section lain, hapus `Object.freeze` pada section itu dan tambahkan catatan di komentar atas `CONFIG`.
2. Tambahkan satu item ke `TUNING_SCHEMA` di `js/TuningModel.js`:

   ```js
   { path: "orb.comboGroundTime", label: "Waktu reset kombo di tanah", min: 0.1, max: 2, step: 0.1, unit: "s" }
   ```

   `min` dan `max` harus mencakup nilai default, atau tes `tuning.test.mjs` gagal.
3. Pastikan kode yang memakai nilai itu membacanya dari `CONFIG` **saat dipakai**, bukan menyimpannya di variabel level modul atau di konstruktor. Kalau tidak, slider tidak berpengaruh sampai level dimuat ulang.
4. Untuk menyimpan hasil tuning: tekan "Salin nilai" di panel dan tempel ke `settings.js`.

## 7. Orang baru di Credits

Layar Credits (tombol CREDITS di menu utama) membaca satu daftar: `js/credits.js`. Tidak ada kode lain yang perlu diubah.

1. Tambahkan objek ke array `CREDITS`:

   ```js
   { name: "Nama Lengkap", id: "2310123456", photo: "assets/images/credits/nama.png" },
   ```

   - `name`: nama yang ditampilkan. Nama panjang diperkecil otomatis (sampai 8 px), tetapi nama yang sangat panjang tetap bisa terpotong; singkat bila perlu.
   - `id`: nomor induk (NRP) **sebagai string**, supaya angka nol di depan tidak hilang.
   - `photo`: path relatif terhadap `index.html`, atau `null` untuk siluet berinisial.
2. Taruh fotonya di `assets/images/credits/`. Gunakan foto potret (rasio sekitar 3:4, mis. 300×400 px). Foto dipotong dari tengah agar pas, tidak diregangkan, jadi wajah sebaiknya di tengah bingkai. Format PNG/JPG/WebP. Ukuran file kecil (di bawah ±200 KB) lebih baik.
3. Bila ada lebih dari `CONFIG.credits.perPage` (3) orang, layar otomatis berhalaman; pemain berpindah dengan A/D, panah, atau tombol `<` `>`.
4. Jalankan `node --test`: tes `credits.test.mjs` memastikan setiap entri punya nama dan NRP berupa string, dan file foto yang disebut benar-benar ada.

Dua entri bawaan adalah **placeholder**. Ganti `name` dan `id`, lalu timpa `anggota_1.png` dan `anggota_2.png` dengan foto asli (atau ubah `photo` agar menunjuk file lain). Bila foto gagal dimuat (path salah), layar tetap jalan dan menampilkan siluet.

## 8. Sebelum menyelesaikan tugas apa pun

- [ ] `node --test` lolos.
- [ ] Tidak ada angka ajaib baru di luar `settings.js`.
- [ ] Game dijalankan lewat server statis, level dimuat tanpa error di konsol.
- [ ] `docs/ARCHITECTURE.md` diperbarui (tabel entity, daftar event, bagian "Masalah yang diketahui").
- [ ] Bagian panduan ini yang berubah ikut diperbarui.
