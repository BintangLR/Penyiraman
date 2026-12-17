# Irigasi Cerdas Lahan Toraja — Frontend Dashboard

Starter frontend React + Vite untuk halaman **Beranda/Dashboard** berdasarkan desain referensi pengguna.

## Cakupan versi awal
- Responsive desktop + mobile/PWA layout
- Sidebar desktop dan bottom navigation mobile
- Ringkasan 9 zona dan 27 sensor
- Status zona Kering/Normal/Basah
- Peta visual 9 zona (dummy)
- Grafik kelembapan (dummy SVG)
- Kontrol cepat penyiraman (dummy/local state)
- Status ESP32/Firebase (dummy)
- Data masih mock; belum terhubung Firebase/ESP32

## Menjalankan
```bash
npm install
npm run dev
```

## Tahap berikutnya
1. Pisahkan route Beranda/Zona/Grafik/Riwayat/Jadwal/Pengaturan.
2. Sambungkan Firebase Realtime Database.
3. Ganti mock data dengan data 9 zona dan 27 sensor.
4. Tambahkan Firebase Auth untuk Admin/Operator.
5. Tambahkan PWA manifest + service worker.
