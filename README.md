# 🎮 MOJO CREW

**Among Us-inspired social deduction game set in Kelurahan Mojo 2, Kecamatan Gubeng, Surabaya.**

*Permainan deduksi sosial terinspirasi Among Us berlatar Kelurahan Mojo 2, Kecamatan Gubeng, Surabaya.*

---

## 📖 Cara Main / How to Play

### Bahasa Indonesia

1. **Buat atau Gabung Ruangan** — Host membuat ruangan dan membagikan KODE MOJO (6 karakter) ke teman-teman. Pemain lain memasukkan kode untuk bergabung.
2. **Peran** — Saat permainan dimulai, setiap pemain diam-diam diberi peran: **Relawan KKN** (Crewmate) atau **Warga Bermasalah** (Impostor).
3. **Tugas KKN** — Relawan KKN harus menyelesaikan tugas-tugas KKN di seluruh peta (RW 9–13). Selesaikan semua tugas untuk menang!
4. **Warga Bermasalah** — Impostor berpura-pura membantu sambil diam-diam mengeliminasi relawan dan melakukan sabotase.
5. **Rapat Warga** — Jika menemukan jasad atau ada kecurigaan, panggil rapat! Diskusikan dan voting untuk mengeluarkan tersangka.
6. **Menang** — Relawan menang jika semua tugas selesai ATAU semua impostor dikeluarkan. Impostor menang jika jumlah mereka sama dengan relawan ATAU sabotase kritis berhasil.

### English

1. **Create or Join Room** — Host creates a room and shares the KODE MOJO (6-char code). Others join using the code.
2. **Roles** — Each player is secretly assigned: **Relawan KKN** (Crewmate) or **Warga Bermasalah** (Impostor).
3. **KKN Tasks** — Crewmates complete community service tasks across the map (RW 9–13).
4. **Impostors** — Pretend to help while secretly eliminating crewmates and sabotaging.
5. **Rapat Warga (Meeting)** — Report bodies or call emergency meetings to discuss and vote.
6. **Win Conditions** — Crewmates win by completing all tasks OR ejecting all impostors. Impostors win by reaching parity OR completing a critical sabotage.

---

## 📋 Daftar Tugas KKN / Task List

| # | Tugas | Lokasi | Tipe |
|---|-------|--------|------|
| 1 | Pendataan UMKM | Pos RW 9 | Isi formulir berurutan |
| 2 | Pasang WiFi | Pos RW 10 | Sambung kabel warna |
| 3 | Bagi Sembako | Pos RW 11 | Klik paket berurutan |
| 4 | Upload Website | Pos RW 12 | Tekan & tahan |
| 5 | Foto Produk UMKM | Warung UMKM | Cocokkan produk |
| 6 | Bersih Lapangan | Lapangan | Klik sampah |
| 7 | Absen Kegiatan | Balai Kelurahan | Geser kartu |

---

## 🚀 Deploy

### Local Development

```bash
# Clone & install
git clone <repo-url>
cd mojo-crew
npm install

# Start server (serves both frontend & backend)
npm start

# Open http://localhost:3000
```

### Production: Vercel + Railway

**Backend (Railway):**
1. Push repo to GitHub
2. Connect to [Railway](https://railway.app)
3. Set environment variables: `PORT=3000`, `CLIENT_URL=https://your-vercel-url.vercel.app`
4. Deploy — Railway will use `railway.toml`

**Frontend (Vercel):**
1. Connect the same repo to [Vercel](https://vercel.com)
2. It will use `vercel.json` to serve the `public/` folder
3. Update the Socket.io connection URL in `game.js` to point to your Railway backend URL

### All-in-One (Railway only)

For simplicity, deploy everything on Railway — it serves both the Express static files and Socket.io.

---

## 🎨 Pengaturan / Settings

Host can configure:
- **Warga Bermasalah**: 1–2 impostors
- **Jumlah Tugas**: 3–7 tasks per player
- **Waktu Diskusi**: 30–120 seconds
- **Waktu Voting**: 15–60 seconds

---

## 🗺️ Peta / Map

The map is a stylized top-down view of Kelurahan Mojo 2:
- **Balai Kelurahan** — Central hub (spawn point)
- **Pos RW 9–13** — Community posts across the map
- **Warung UMKM** — Market area
- **Masjid** — Community gathering point
- **Lapangan** — Open field

Vent connections: RW9↔RW10, RW11↔RW12, Warung↔Lapangan, Balai↔Masjid

---

## 📱 PWA

Mojo Crew is installable as a Progressive Web App:
- Add to Home Screen on iOS/Android
- Offline loading screen support
- Standalone display mode

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5 + CSS3 + Canvas API
- **Backend**: Node.js + Express + Socket.io
- **PWA**: manifest.json + Service Worker
- **No game engines** — pure Canvas 2D rendering

---

## 👥 Kredit / Credits

**KKN Non Reguler Kelompok 11**
Universitas 17 Agustus 1945 Surabaya (UNTAG Surabaya)

Kelurahan Mojo 2, Kecamatan Gubeng, Kota Surabaya

---

## 📄 License

MIT License — Built for educational and community service purposes.
