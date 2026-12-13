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

## Belum ada (fasa seterusnya)
1. **Laporan dikongsi semua pengguna**: sekarang laporan disimpan dalam phone sendiri. Seterusnya: Supabase table `reports` + Realtime, auto-luput selepas beberapa jam, undi "masih ada / dah tiada".
2. **Trafik live**: kumpul kelajuan GPS pengguna (crowdsourced) ke backend, atau guna API trafik berbayar (TomTom/HERE/Mapbox), dan warnakan jalan ikut kesesakan.
3. **Akaun pengguna, lokasi kegemaran (Rumah/Kerja), sejarah carian.**
4. **Amaran had laju & kamera AES** (data OSM `maxspeed` + senarai kamera).
5. **App native (Expo + MapLibre React Native)**: untuk GPS di latar belakang, Android Auto / CarPlay.
