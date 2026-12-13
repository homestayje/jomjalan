# JomJalan – Prototaip Web App Navigasi (gaya Waze)

## Ciri
- Cari destinasi (autocomplete), atau tekan peta untuk pilih lokasi
- Kira laluan + laluan alternatif (masa, jarak, waktu tiba)
- Navigasi live ikut GPS: kamera ikut arah kereta (3D tilt), arahan belokan BM, jarak ke belokan seterusnya, "Kemudian: …"
- Arahan suara Bahasa Melayu (guna suara ms/id dalam phone)
- Auto kira semula laluan bila tersasar (>50 m)
- ETA, baki masa/jarak, meter laju
- Butang Lapor (Polis, Kemalangan, Jalan sesak, Bahaya, Lubang, Jalan tutup)
- Mod **Demo**: simulasi pemanduan 70 km/j sepanjang laluan (untuk test dari meja)
- PWA: boleh "Add to Home Screen", skrin tak padam semasa navigasi

## Cara run
GPS cuma berfungsi di **HTTPS** atau `localhost`.

```bash
cd jomjalan
npx serve .          # buka http://localhost:3000
```

Untuk test di phone: deploy ke Vercel/Netlify/Cloudflare Pages (drag & drop folder ni), buka link HTTPS di phone, benarkan lokasi.

## Server yang digunakan (percuma – untuk prototaip SAHAJA)
| Fungsi | Sekarang | Untuk production |
|---|---|---|
| Peta | OpenFreeMap (tiles.openfreemap.org) | OpenFreeMap / host sendiri / MapTiler / Mapbox |
| Carian | Photon (photon.komoot.io) | Host Photon sendiri, atau Google Places / Mapbox Search (lebih tepat untuk alamat MY) |
| Laluan | OSRM demo server | Host OSRM / Valhalla / GraphHopper sendiri dengan data Malaysia dari Geofabrik |

Server demo OSRM & Photon ada had penggunaan dan tak boleh dipakai untuk app awam. Tukar URL dalam `CFG` di atas `index.html`.

## Ciri baru (Dis 2026)
- **Kos Sebenar Perjalanan**: setiap laluan tunjuk anggaran tol + minyak; laluan "Tanpa tol" ditambah automatik. Tetapan kereta (jenis minyak, L/100km, kadar tol) di butang gear. Harga minyak ikut MOF 10–16 Dis 2026: kemas kini `FUELS` dalam index.html setiap minggu.
- **Mod Konvoi**: cipta/sertai kod 5 huruf, kongsi link `?k=KOD`. Kedudukan ahli live (Supabase Realtime presence), destinasi boleh dikongsi, amaran bila ahli tertinggal >2.5 km.
- **Pengesan Lubang Automatik**: sensor gegaran phone semasa navigasi (laju >15 km/j) rekod lubang ke jadual `jomjalan_potholes` (projek Supabase JomStay). Titik lubang dipaparkan atas peta; amaran suara bila lubang yang disahkan (≥2 kali dikesan atau gegaran kuat) ada di hadapan.

- **Co-pilot AI berloghat** (butang mic): Ganu, Kelate, Utara atau Standard. Cari tempat sepanjang laluan ("nasi dagang buka sekarang, jangan lencong jauh"), singgah (waypoint), WhatsApp ETA, lapor, tamat navigasi. Backend: Edge Function `jomjalan-copilot` (projek Supabase JomStay, kod dalam `supabase/functions/`). Perlu secret `ANTHROPIC_API_KEY` atau `GEMINI_API_KEY`. Had: 80 permintaan/peranti/hari, 3000/hari semua.

- **Suara sendiri**: (1) Rakam 31 klip arahan dalam app (⚙️ → Rakam suara saya), disimpan dalam phone (IndexedDB), dicantum masa navigasi; (2) Klon ElevenLabs melalui Edge Function `jomjalan-tts` (secret `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, pilihan `ELEVENLABS_MODEL`). Had 400/peranti/hari.

- **Tema Pop (lalai, v0.10)**: gaya Riff: biru elektrik, kuning, navy; tajuk Archivo tebal, badan Inter; kad putih, butang pil, banner biru, peta rata lembut dengan laluan biru bergaris navy.
- **Susun atur Gaya Pop (v0.11)**: mula guna 3 langkah (kereta, loghat & nama, kebenaran), nav bawah pil navy, kad cadangan ikut masa (rumah, waktu solat JAKIM via Aladhan, terkini), Disimpan, kad "Pilihan JomJalan" + pecahan kos + elak tol, Pelan perjalanan berbilang singgahan, Profil, co-pilot gaya chat.
- **Carian berlapis + Tambah tempat (v0.16.1)**: tempat komuniti (`jomjalan_places`, RPC `jomjalan_place_add` had 10/hari, `jomjalan_place_report` sorok selepas 3 laporan) + Photon + Nominatim (bila hasil < 3, maks 1 permintaan/1.2 s). Butang "Tambah tempat" bila tak jumpa: pin tengah peta, pilih kategori.
- **Avatar kereta AI (v0.16)**: Garaj → Upload gambar kereta → Edge Function `jomjalan-avatar` simpan gambar (bucket peribadi `jomjalan-avatar-src`), hantar ke Tripo P1 (low-poly, ~4k muka), simpan GLB ke bucket awam `jomjalan-avatars`, profil dikemas kini (`car_glb`). Pemuat GLB sendiri dalam app (tanpa Draco/meshopt). Had 3/bulan/pengguna, 30/hari sistem. Secret wajib: `TRIPO_API_KEY`.
- **Profil pengguna (v0.14)**: tanpa log masuk; rahsia rawak dalam telefon, PID awam = sha256. Gambar (JPEG 192px dalam data URL) atau avatar emoji, nama, kawasan, bio, tahap ikut km, 8 lencana, statistik, kereta 3D. Kad profil awam dalam Komuniti, butang 👍 Membantu, kod sandaran untuk tukar telefon. RPC: `jomjalan_profile_save`, `jomjalan_profile_restore`, `jomjalan_chat_post`, `jomjalan_chat_like`.
- **Carian Malaysia sahaja (v0.13)**: Photon dengan bbox Malaysia + tapis countrycode MY; berat ke lokasi GPS (atau KL jika di luar Malaysia).
- **Komuniti jalan (v0.13)**: chat ikut kawasan (15 km + sepanjang laluan), mesej 3 jam terakhir, butang pantas (jem, roadblock, JPJ, kemalangan, banjir), taip dikunci semasa memandu. Supabase `jomjalan_chat` (had 1 mesej/8 s & 30/jam, mesej disorok selepas 3 laporan) + realtime.
- **Kereta 3D (v0.12)**: model low-poly dijana dengan three.js (hatchback, sedan, SUV, MPV, pikap, motosikal), 8 warna; dilukis atas peta sebagai custom layer ikut arah; skrin Garaj dengan pratonton boleh dipusing; model ikut pilihan kereta (Myvi→hatchback, X50→SUV…). Generik, bukan model rasmi pengeluar.
- **Tema lain**: Miniature ( bandar mainan, bangunan 3D pastel, kereta mainan, kabur tilt-shift), Colour Poly (tekstur low-poly, butang heksagon) dan Glass. Pilih di ⚙️; pilihan "Bangunan 3D" untuk mod ringan.

## Fasa 0: Mod Uji Pandu (v0.9.0-uji)
- Log setiap perjalanan (GPS mentah, arahan disebut + jarak/saat sebelum belok, reroute, GPS ditolak, FPS, butang Salah!) → IndexedDB + auto-hantar ke jadual Supabase `jomjalan_trip_logs` (insert sahaja; dibaca melalui service role).
- Arahan ikut masa: awal ~30 s, sedia ~12 s, sekarang ~4 s sebelum belok (ikut laju).
- GPS: tolak lompatan, penapis Kalman, puck beranimasi & lekat pada laluan bila <25 m, reroute perlukan 3 bacaan + 4 s di luar laluan (ikut ketepatan GPS).
- Isyarat tepi skrin + getaran sebelum belok; mod ringan automatik bila FPS < 35; pixelRatio dihadkan 2.
- HUD debug (tekan meter laju), butang Banding dalam Waze/Google + catat ETA mereka.

## Belum ada (fasa seterusnya)
1. **Laporan dikongsi semua pengguna**: sekarang laporan disimpan dalam phone sendiri. Seterusnya: Supabase table `reports` + Realtime, auto-luput selepas beberapa jam, undi "masih ada / dah tiada".
2. **Trafik live**: kumpul kelajuan GPS pengguna (crowdsourced) ke backend, atau guna API trafik berbayar (TomTom/HERE/Mapbox), dan warnakan jalan ikut kesesakan.
3. **Akaun pengguna, lokasi kegemaran (Rumah/Kerja), sejarah carian.**
4. **Amaran had laju & kamera AES** (data OSM `maxspeed` + senarai kamera).
5. **App native (Expo + MapLibre React Native)**: untuk GPS di latar belakang, Android Auto / CarPlay.
