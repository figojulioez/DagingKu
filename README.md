# DagingKu – Dashboard Performance Optimization

## Deskripsi Proyek

Proyek ini merupakan proses analisis dan optimasi performa dashboard admin DagingKu. Optimasi dilakukan pada `DashboardController` Laravel yang bertugas mengambil dan mengolah data pengguna, pemindaian daging, transaksi, serta informasi keuangan untuk ditampilkan pada dashboard.

Pengujian dilakukan untuk membandingkan kondisi sebelum dan sesudah optimasi menggunakan Lighthouse dan k6.

## Struktur Branch

| Branch | Deskripsi |
|---|---|
| `baseline` | Kode sebelum optimasi |
| `optimized` | Kode setelah optimasi |

## Bottleneck yang Ditemukan

1. Seluruh data scan diambil menggunakan `Scan::query()->get()` dan diolah menggunakan Collection PHP.
2. Seluruh transaksi diambil sebelum dilakukan penyaringan dan pengelompokan.
3. Seluruh pengguna diambil sebelum dilakukan penghitungan statistik.
4. Relasi pengguna pada riwayat scan belum menggunakan eager loading sehingga berpotensi menimbulkan N+1 query.

## Teknik Optimasi

1. **SQL Aggregation:** Menggunakan `SUM()`, `COUNT()`, dan `GROUP BY` untuk memindahkan proses agregasi ke database.
2. **Query Optimization:** Membatasi pengambilan data menggunakan `limit()` dan melakukan penghitungan langsung melalui query database.
3. **Eager Loading:** Menggunakan `with('user:id,name,email')` untuk mengurangi potensi N+1 query.
4. **Caching:** Menggunakan `Cache::remember()` dengan durasi penyimpanan 30 detik untuk mengurangi eksekusi query berulang.

## Perbandingan Hasil Lighthouse

| Metrik | Baseline | Optimized |
|---|---:|---:|
| Performance | 86 | 97 |
| Accessibility | 91 | 91 |
| Best Practices | 100 | 100 |
| SEO | 91 | 91 |

Performance meningkat sebesar 11 poin setelah optimasi.

## Perbandingan Hasil k6

| Metrik | Baseline | Optimized |
|---|---:|---:|
| Total Request | 901 | 874 |
| Request Failed | 0% | 0% |
| Average Response Time | 324,01 ms | 362,09 ms |
| Median Response Time | 290,20 ms | 303,33 ms |
| P95 Response Time | 481,02 ms | 649,86 ms |
| Maximum Virtual Users | 20 | 20 |

**Catatan:** Seluruh request berhasil pada kedua pengujian. Namun, waktu respons backend setelah optimasi mengalami peningkatan. Oleh karena itu, optimasi backend belum dapat dinyatakan berhasil mempercepat respons berdasarkan hasil pengukuran ini.

## Pengujian

### Lighthouse

Lighthouse digunakan untuk mengukur kualitas performa frontend, Accessibility, Best Practices, dan SEO.

### k6

k6 digunakan untuk menguji respons backend dashboard dengan skenario beban hingga 20 Virtual Users selama sekitar satu menit.

Contoh menjalankan pengujian menggunakan Docker:

```bash
docker run --rm \
  -v "C:\dev\k6-testing:/scripts" \
  -e BASE_URL="http://host.docker.internal:8000" \
  -e SESSION="COOKIE_VALUE" \
  grafana/k6 run /scripts/dashboard-test.js
```

Ganti `COOKIE_VALUE` dengan session milik sendiri. Jangan menyimpan cookie atau kredensial pribadi di repositori GitHub.

## Kesimpulan

Optimasi menghasilkan peningkatan skor Performance Lighthouse dari 86 menjadi 97. Namun, hasil k6 menunjukkan peningkatan average dan P95 response time. Evaluasi lebih lanjut diperlukan untuk mengetahui pengaruh caching, kondisi server, dan proses query terhadap waktu respons backend.

## Teknologi

- Laravel
- PHP
- MySQL
- Inertia.js
- Lighthouse
- Grafana k6
- Docker
