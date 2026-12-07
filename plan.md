# Plan — "Agent Swarm Rebuild" (banyak kursor membangun halaman)

Referensi: video `Biarkan agent yang bekerja kita tinggal turu saja..mp4` (56,6 dtk, 716×1274, 30 fps), dipelajari
per detik + crop layar beresolusi penuh di momen kunci. Situsnya berbeda (portfolio editor/VFX "RENANDO"), jadi yang
kita ambil **mekanik interaksinya**, bukan tampilan/kontennya. Desain kita tetap Mars Mission Control.

---

## 1. Analisis video, frame demi frame

| Waktu | Yang terjadi di layar |
|---|---|
| 0,0–1,0 s | Halaman hitam kosong, hanya logo "R" redup di tengah. **Dua gerombolan kursor panah berwarna** (teal, pink, ungu, kuning, ~15–20 buah) terbang masuk dari kiri & kanan seperti kawanan burung. Toolbar kecil di bawah: `Scanning page… ▭ [Tour] [1x] [🔊] [✕]`. |
| 1,0–2,0 s | Seluruh halaman muncul sebagai **blueprint/wireframe**: latar biru-abu, kotak outline biru tiap elemen, **handle seleksi** (titik putih di sudut), **badge ukuran** cyan di bawah elemen (mis. `120 × 48`), guide line vertikal merah di kiri, ruler biru di atas. Gambar hero = kotak abu dengan ikon gambar. Kursor I-beam muncul di kotak teks; teks seperti `EDITOR |`, `Merangkai |` sedang **diketik**. Toolbar: `●●●●● 18 agents · 0 / 364 layers`. |
| 2,0–4,0 s | Layer hero "jadi" satu per satu: judul besar merah, foto, teks paragraf (dengan kotak seleksi + I-beam saat diketik), tombol CTA (kursor "klik" di atasnya). Tanda `+` (crosshair) berkedip di titik-titik yang sedang di-*place*. Nav atas terisi item per item, kursor menempel di tiap item. Counter: `13 / 364` → `41 / 364`. Tombol `Tour` berubah jadi `Touring` (aktif, biru). |
| 4–8 s | **Auto-scroll pelan** ke bawah. Section berikut masih wireframe sampai kursor datang. Kursor berpencar, masing-masing menuju elemen berbeda, lalu kembali bergerombol. |
| 8–12 s | Section "Karya": kartu video muncul dengan **kotak seleksi merah + handle**, isi gambar "di-scan" (blur/glitch → tajam). Jumlah agent naik `19 → 23` (agent baru masuk dari tepi). Logo klien di bawah juga dibangun dengan kotak seleksi + badge ukuran. |
| 12–22 s | Section Awards: angka besar `10+`, daftar penghargaan ditulis baris per baris. Crosshair `+` tersebar di area kosong (penanda "slot" yang akan diisi). Counter `173 / 364`, `24 agents`. |
| 22–30 s | Section "From Raw to Real": judul besar diketik, gambar besar di-drag/resize masuk (kotak biru dengan handle berubah ukuran lalu terisi). |
| 30–45 s | Section About/Journey: teks panjang, timeline, kartu merah. Kursor bergerak lebih cepat; beberapa elemen dibangun paralel oleh banyak agent sekaligus. Highlight biru (seleksi teks) di beberapa baris. |
| 45–52 s | Section Contact: judul, baris kontak (ikon + teks), kartu video. `30 agents · 362 / 364 layers`. |
| 52–55 s | **Finale**: semua kursor terbang berkumpul lalu **membentuk cincin/lingkaran** mengitari satu elemen (kartu video "Make it feel real"), berputar. |
| 55–56,6 s | Toolbar berubah: `Rebuilt by 30 agents in 51.4s ▭ [🔊] [Go live] [Replay] [✕]`. Halaman sekarang tampil normal penuh. |

### Ringkasan mekanik
1. **Swarm kursor** — 18→30 kursor panah berwarna pastel, bergerak dengan easing + sedikit jitter, kadang bergerombol (*flocking*), kadang berpencar ke target masing-masing. Agent baru bertambah seiring progres.
2. **Blueprint state** — sebelum dibangun, tiap elemen tampil sebagai wireframe: outline, placeholder gambar, teks tersembunyi.
3. **Build per layer** — tiap elemen (= layer) "dikerjakan" satu agent: kursor terbang ke elemen → kotak seleksi + handle + badge ukuran → aksi sesuai jenis (ketik teks / isi gambar / klik tombol / resize kotak) → elemen jadi normal.
4. **Auto-scroll tour** dari atas ke bawah, diikat ke progres layer.
5. **Toolbar HUD** — status (`Scanning page…` → `N agents · x / y layers` + progress bar), tombol Tour/Touring, kecepatan `1x`, suara, tutup; akhir: `Rebuilt by N agents in Xs` + `Go live` / `Replay`.
6. **Finale ring** — kursor membentuk lingkaran berputar mengelilingi elemen terakhir sebelum menghilang.

---

## 2. Adaptasi ke situs kita (Mars Mission Control)

Tema: **"Ground crew rebuilding mission control"** — kursor = *crew agents*, warna dari token kita
(`--hud`, `--teal`, `--amber`, `--mars` + 2–3 pastel turunan). Badge ukuran pakai font `--mono`, gaya chamfer HUD.

Kapan muncul (usulan — lihat §6 keputusan):
- **Manual**: tombol `Rebuild` di `StatusDock`, perintah terminal `rebuild`, dan URL `?build`.
- **Opsional otomatis**: sekali per sesi, tepat setelah intro selesai (`finishIntro()` → phase `landing`).
- **Tidak pernah** saat `REDUCED_MOTION`, mode `lite`, `no-webgl`, `walking`, AR terbuka, atau brief terbuka.

Yang dibangun: hanya **DOM HUD** (`.page` — Telemetry, PilotCard, MissionPanel, section 01–08, Credits).
Canvas Mars tetap jalan di belakang. *Stretch*: Mars tampil `wireframe` sampai layer hero selesai.

---

## 3. Arsitektur

### File baru — `src/build/` (lazy chunk, seperti `ar/`)
| File | Isi |
|---|---|
| `src/build/layers.ts` | `scanLayers(root)`: kumpulkan elemen target (`h1–h3, p, li, img, canvas, button, a.btn, .mission-row, .panel, …` atau yang ber-atribut `data-build`), buang yang tak terlihat / terlalu kecil, urutkan per section lalu atas→bawah. Tiap `Layer` = `{ el, kind: 'text' \| 'media' \| 'control' \| 'box', rect, section }`. |
| `src/build/swarm.ts` | Simulasi agent murni (tanpa React): posisi, kecepatan, target, state (`idle → fly → select → act → done`), flocking ringan (cohesion + separation), spawn agent baru dari tepi layar, formasi ring di akhir. Satu `tick(dt)` per frame. |
| `src/build/overlay.ts` | Render ke **satu `<canvas>` 2D fixed fullscreen** (bukan 30 elemen DOM): kursor panah, kotak seleksi + 4 handle, badge `W × H`, crosshair `+`, I-beam, guide line merah, ruler atas. DPR-aware, `pointer-events: none`. |
| `src/build/BuildTour.tsx` | Default export (untuk `React.lazy`). Orkestrasi: scan → spawn → loop rAF (`swarm.tick` + `overlay.draw`) → assign layer ke agent → saat agent selesai, `el.classList.add('bl-done')` → auto-scroll → finale → toolbar selesai. Cleanup penuh saat unmount. |
| `src/build/BuildBar.tsx` | Toolbar `role="toolbar"`: avatar dot agent, `N agents · x / y layers`, progress, `Tour/Touring` (pause/resume), kecepatan `1x/2x/4x`, suara, `✕` (Esc). Akhir: `Rebuilt by N agents in Xs` + `Go live` + `Replay`. |
| `src/build/sfx.ts` (opsional) | WebAudio: klik halus / ketikan, default **mute**. |

### Perubahan file lama
- `src/state/store.ts` — tambah `build: 'off' \| 'scanning' \| 'touring' \| 'paused' \| 'done'` + action `startBuild()`, `stopBuild()`. Progres per-frame (`layersDone`, `agents`) di objek mutable `buildLive` (pola `live`, **jangan** di zustand).
- `src/App.tsx` — `const BuildTour = lazy(() => import('./build/BuildTour'))`, render saat `build !== 'off'`; mirror ke `<html data-build="on">`.
- `src/hud/Chrome.tsx` — tombol `Rebuild` di `StatusDock`.
- `src/hud/Terminal.tsx` — perintah `rebuild` di `COMMANDS` + `run()`.
- `src/intro/ParticlePortrait.tsx` / `timeline.ts` — (jika autoplay disetujui) panggil `startBuild()` setelah `finishIntro()`; flag sessionStorage `build-seen`. Dukungan `?build`.
- `src/styles.css` — banner baru `/* ---------- build tour ---------- */`:
  - `html[data-build="on"] .bl:not(.bl-done)` → wireframe: `outline: 1px solid color-mix(var(--hud) 60%)`, `color: transparent`, `background: transparent`, `box-shadow: none`; media → `opacity: 0` + pseudo placeholder biru.
  - Teks "diketik": reveal `clip-path: inset(0 100% 0 0)` → `inset(0)` dalam durasi ∝ panjang teks (CSS var `--bl-dur`) — **tanpa mengubah textContent** (aman untuk React).
  - Media: blur + `filter: saturate(0)` → normal (efek "scan").
  - `.bl-done` transisi 250–400 ms.
  - `@media (prefers-reduced-motion: reduce)` → tour tidak pernah jalan.
- `docs/agent/codemap.md` (wajib, `docs:check`), `docs/fitur.md` (fitur + kontrol), `docs/arsitektur.md` (state `build`).
- `scripts/smoke.mjs` — cek baru: `?build` → `.build-bar` muncul → klik `✕` → semua `.bl` hilang dari state wireframe. **Selector lama tidak diubah** (invariant 6).

### Aturan perilaku
- **Kecepatan**: target ±25 s di 1x untuk seluruh halaman (video 51 s terasa terlalu lama untuk pengunjung). 2x/4x mempercepat `dt` simulasi.
- **Paralel**: tiap agent memegang 1 layer; layer dalam satu section dibagi paralel, section berikutnya baru "dibuka" saat section aktif ≥ 80 %.
- **Auto-scroll**: `scrollTo` lembut mengikuti section aktif. Wheel/touch/keyboard dari user → status `paused` (tombol jadi `Tour` lagi), sisa layer **langsung selesai** di area yang di-scroll user agar konten tak pernah terkunci.
- **Agent count**: per `tier` — high 30 (mulai 18), mid 20, low 12. Spawn bertahap seperti video.
- **Selesai / ✕ / Esc / Go live**: semua layer `bl-done` instan, overlay fade out, kelas `bl*` dibersihkan, `data-build` dihapus.
- **SEO/a11y**: konten tetap utuh di DOM sejak awal (kelas hanya ditambah client-side); canvas overlay `aria-hidden`; toolbar bisa difokus; `aria-live="polite"` hanya untuk pesan akhir.
- **Kebenaran konten (invariant 7)**: angka di toolbar adalah jumlah layer/agent nyata dari simulasi, bukan statistik karangan.

---

## 4. Fase kerja

### Fase A — Fondasi (state + scan + wireframe)
- [ ] `build` state + `buildLive`, `data-build` di `<html>`, lazy `BuildTour`.
- [ ] `scanLayers()` + kelas `.bl` + CSS wireframe.
- [ ] Tombol `Rebuild`, perintah `rebuild`, `?build`.
- **Selesai bila**: `?build` menampilkan seluruh HUD sebagai wireframe, `✕` mengembalikan normal. Build lulus.

### Fase B — Swarm + overlay canvas
- [ ] `swarm.ts`: gerak kursor, flocking, target, spawn bertahap.
- [ ] `overlay.ts`: kursor, kotak seleksi + handle, badge ukuran, crosshair, I-beam.
- **Selesai bila**: 30 kursor jalan stabil ≥ 55 fps di desktop high tier; tidak ada alokasi per frame yang berarti.

### Fase C — Build per layer + auto-scroll
- [ ] Siklus agent `fly → select → act → done` per jenis layer (ketik / scan media / klik kontrol / resize box).
- [ ] Auto-scroll terikat progres; interupsi user → pause + selesaikan area terlihat.
- [ ] Toolbar `BuildBar` lengkap (counter, progress, Tour/Touring, 1x/2x/4x, suara, ✕).
- **Selesai bila**: tur penuh atas→bawah ±25 s, counter akurat, semua elemen berakhir normal.

### Fase D — Finale + polish
- [ ] Formasi ring berputar di elemen terakhir (Comms / Credits), lalu kursor fade.
- [ ] Toolbar akhir `Rebuilt by N agents in Xs` + `Go live` + `Replay`.
- [ ] SFX opsional (default mute). *Stretch*: Mars wireframe → solid saat hero selesai.
- [ ] Mobile: agent lebih sedikit, toolbar ringkas, tidak bentrok dengan dock bawah.

### Fase E — Verifikasi & dokumen
- [ ] `npm run build`, `npm run docs:check`, `npm run smoke` (+ cek baru).
- [ ] Cek manual: desktop 1440, 1100 breakpoint, mobile 375; reduced-motion; lite; no-webgl.
- [ ] Update `codemap.md`, `fitur.md`, `arsitektur.md`.

---

## 5. Risiko & mitigasi
| Risiko | Mitigasi |
|---|---|
| Biaya render ganda (Mars WebGL + overlay) di HP | Canvas 2D tunggal, agent sedikit di tier low, pause tour saat tab hidden, skip di `lite`. |
| Mengubah DOM React (teks) bikin konflik render | Tidak menyentuh `textContent`; hanya kelas + CSS var + clip-path. |
| User terkunci menunggu animasi | Scroll manual = pause + konten terlihat langsung jadi; `✕`/Esc selalu tersedia; tidak autoplay tanpa persetujuan. |
| Layout bergeser saat elemen "jadi" | Wireframe pakai `outline` & `color: transparent` (ukuran box sama), bukan `display:none`. |
| Tabrakan dengan intro / return gesture (`useReturnGesture`) | Tour hanya di phase `landing`; return gesture dinonaktifkan selama `build` aktif. |

---

## 6. Keputusan yang perlu dari pemilik
1. **Autoplay** sekali per sesi setelah intro, atau **hanya manual** (tombol/terminal/`?build`)? *Rekomendasi: manual + `?build`*, karena intro partikel kita sudah panjang.
2. Durasi target 1x: **±25 s** (rekomendasi) atau mirip video ±50 s?
3. Label nama kecil di kursor (mis. `CREW-07`) — ya/tidak? (Video tidak memakai label.)
4. Stretch Mars wireframe — masuk lingkup sekarang atau nanti?
