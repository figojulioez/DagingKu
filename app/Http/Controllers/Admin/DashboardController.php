<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Scan;
use App\Models\Transaksi;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Support\Facades\Cache;
class DashboardController extends Controller
{

    public function index(): Response
    {
        $pengguna = fn () => User::query()
        ->where('role', Role::Pengguna->value);

    // Mengambil seluruh data scan ke memori PHP
        $semuaScan = Scan::query()->get();

    // Menghitung total scan menggunakan PHP
        $totalScan = (int) $semuaScan->sum('jumlah_scan');

        $scanHariIni = (int) $semuaScan
        ->filter(fn ($scan) =>
            $scan->tanggal_scan >= now()->startOfDay()
        )
        ->sum('jumlah_scan');

    // Mengelompokkan scan per hari di PHP
        $perHari = $semuaScan
        ->filter(fn ($scan) =>
            $scan->tanggal_scan >= now()->subDays(6)->startOfDay()
        )
        ->groupBy(fn ($scan) =>
            $scan->tanggal_scan->toDateString()
        )
        ->map(fn ($grup) => $grup->sum('jumlah_scan'));

        $chart = collect(range(6, 0))->map(function (int $i) use ($perHari) {
            $tanggal = now()->subDays($i);

            return [
                'tanggal' => $tanggal->toDateString(),
                'label' => $tanggal->format('d/m'),
                'total' => (int) $perHari->get($tanggal->toDateString(), 0),
            ];
        })->values();

    // Mengambil seluruh transaksi ke memori PHP
        $semuaTransaksi = Transaksi::query()->get();

        $awalBulan = now()->startOfMonth();
        $awalEnamBulan = now()->startOfMonth()->subMonths(5);

        $transaksiTerbayar = $semuaTransaksi->filter(
            fn ($t) => $t->dibayar_pada !== null
        );

    // Pengelompokan transaksi per bulan di PHP
        $perBulan = $transaksiTerbayar
        ->filter(fn ($t) =>
            $t->dibayar_pada >= $awalEnamBulan
        )
        ->groupBy(fn ($t) =>
            $t->dibayar_pada->format('Y-m')
        )
        ->map(fn ($grup) => (int) $grup->sum('jumlah'));

        $chartKeuangan = collect(range(5, 0))->map(function (int $i) use ($perBulan) {
            $bulan = now()->startOfMonth()->subMonths($i);

            return [
                'bulan' => $bulan->format('Y-m'),
                'label' => $bulan->format('m/Y'),
                'total' => (int) $perBulan->get($bulan->format('Y-m'), 0),
            ];
        })->values();

    // Mengambil seluruh pengguna sebelum menghitung statistik
        $semuaPengguna = $pengguna()->get();

    // Mengambil lima scan terbaru tanpa eager loading relasi user
        $scanTerbaru = Scan::query()
        ->latest('tanggal_scan')
        ->limit(5)
        ->get()
        ->map(fn (Scan $s) => [
            'id' => $s->id,
            'user' => $s->user?->name,
            'email' => $s->user?->email,
            'jumlah' => (int) $s->jumlah_scan,
            'tanggal' => $s->tanggal_scan?->toIso8601String(),
        ]);

        $penggunaTerbaru = $semuaPengguna
        ->sortByDesc('created_at')
        ->take(5)
        ->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'premium_aktif' => $u->isPremiumActive(),
            'created_at' => $u->created_at?->toIso8601String(),
        ])->values();

        return Inertia::render('admin/dashboard', [
            'stats' => [
                'total_pengguna' => $semuaPengguna->count(),
                'premium' => $pengguna()->premiumAktif()->count(),
                'segera_berakhir' => $pengguna()->premiumAktif()
                ->whereNotNull('premium_until')
                ->where('premium_until', '<=', now()->addDays(7))
                ->count(),
                'total_scan' => $totalScan,
                'scan_hari_ini' => $scanHariIni,
            ],
            'keuangan' => [
                'hari_ini' => (int) $transaksiTerbayar
                ->filter(fn ($t) => $t->dibayar_pada >= now()->startOfDay())
                ->sum('jumlah'),
                'bulan_ini' => (int) $transaksiTerbayar
                ->filter(fn ($t) => $t->dibayar_pada >= $awalBulan)
                ->sum('jumlah'),
                'total' => (int) $semuaTransaksi->sum('jumlah'),
                'transaksi_bulan_ini' => $transaksiTerbayar
                ->filter(fn ($t) => $t->dibayar_pada >= $awalBulan)
                ->count(),
            ],
            'chart' => $chart,
            'chart_keuangan' => $chartKeuangan,
            'scan_terbaru' => $scanTerbaru,
            'pengguna_terbaru' => $penggunaTerbaru,
        ]);
    }


// public function index(): Response
// {
//     $data = Cache::remember(
//         'admin.dashboard.data',
//         now()->addSeconds(30),
//         function () {
//             $awalHari = now()->startOfDay();
//             $awalBulan = now()->startOfMonth();
//             $awalEnamBulan = now()->startOfMonth()->subMonths(5);

//             $pengguna = fn () => User::query()
//                 ->where('role', Role::Pengguna->value);

//             // Statistik pengguna
//             $totalPengguna = $pengguna()->count();

//             $premium = $pengguna()
//                 ->premiumAktif()
//                 ->count();

//             $segeraBerakhir = $pengguna()
//                 ->premiumAktif()
//                 ->whereNotNull('premium_until')
//                 ->where('premium_until', '<=', now()->addDays(7))
//                 ->count();

//             // Agregasi scan langsung di database
//             $statistikScan = Scan::query()
//                 ->selectRaw('COALESCE(SUM(jumlah_scan), 0) as total_scan')
//                 ->selectRaw(
//                     'COALESCE(SUM(CASE WHEN tanggal_scan >= ? THEN jumlah_scan ELSE 0 END), 0) as scan_hari_ini',
//                     [$awalHari]
//                 )
//                 ->first();

//             // Mengambil data chart scan selama tujuh hari
//             $perHari = Scan::query()
//                 ->where('tanggal_scan', '>=', now()->subDays(6)->startOfDay())
//                 ->selectRaw('DATE(tanggal_scan) as hari, SUM(jumlah_scan) as total')
//                 ->groupBy('hari')
//                 ->pluck('total', 'hari');

//             $chart = collect(range(6, 0))->map(function (int $i) use ($perHari) {
//                 $tanggal = now()->subDays($i);

//                 return [
//                     'tanggal' => $tanggal->toDateString(),
//                     'label' => $tanggal->format('d/m'),
//                     'total' => (int) $perHari->get($tanggal->toDateString(), 0),
//                 ];
//             })->values();

//             // Agregasi keuangan dalam satu query
//             $keuangan = Transaksi::query()
//                 ->selectRaw('COALESCE(SUM(jumlah), 0) as total')
//                 ->selectRaw(
//                     'COALESCE(SUM(CASE WHEN dibayar_pada >= ? THEN jumlah ELSE 0 END), 0) as hari_ini',
//                     [$awalHari]
//                 )
//                 ->selectRaw(
//                     'COALESCE(SUM(CASE WHEN dibayar_pada >= ? THEN jumlah ELSE 0 END), 0) as bulan_ini',
//                     [$awalBulan]
//                 )
//                 ->selectRaw(
//                     'COUNT(CASE WHEN dibayar_pada >= ? THEN 1 END) as transaksi_bulan_ini',
//                     [$awalBulan]
//                 )
//                 ->first();

//             // Mengambil transaksi hanya dalam rentang enam bulan
//             $perBulan = Transaksi::query()
//                 ->where('dibayar_pada', '>=', $awalEnamBulan)
//                 ->get(['jumlah', 'dibayar_pada'])
//                 ->groupBy(fn (Transaksi $t) => $t->dibayar_pada->format('Y-m'))
//                 ->map(fn ($grup) => (int) $grup->sum('jumlah'));

//             $chartKeuangan = collect(range(5, 0))->map(function (int $i) use ($perBulan) {
//                 $bulan = now()->startOfMonth()->subMonths($i);

//                 return [
//                     'bulan' => $bulan->format('Y-m'),
//                     'label' => $bulan->format('m/Y'),
//                     'total' => (int) $perBulan->get($bulan->format('Y-m'), 0),
//                 ];
//             })->values();

//             // Eager loading untuk menghindari N+1 query
//             $scanTerbaru = Scan::with('user:id,name,email')
//                 ->latest('tanggal_scan')
//                 ->limit(5)
//                 ->get()
//                 ->map(fn (Scan $s) => [
//                     'id' => $s->id,
//                     'user' => $s->user?->name,
//                     'email' => $s->user?->email,
//                     'jumlah' => (int) $s->jumlah_scan,
//                     'tanggal' => $s->tanggal_scan?->toIso8601String(),
//                 ]);

//             // Mengambil hanya lima pengguna terbaru
//             $penggunaTerbaru = $pengguna()
//                 ->latest()
//                 ->limit(5)
//                 ->get()
//                 ->map(fn (User $u) => [
//                     'id' => $u->id,
//                     'name' => $u->name,
//                     'email' => $u->email,
//                     'premium_aktif' => $u->isPremiumActive(),
//                     'created_at' => $u->created_at?->toIso8601String(),
//                 ]);

//             return [
//                 'stats' => [
//                     'total_pengguna' => $totalPengguna,
//                     'premium' => $premium,
//                     'segera_berakhir' => $segeraBerakhir,
//                     'total_scan' => (int) $statistikScan->total_scan,
//                     'scan_hari_ini' => (int) $statistikScan->scan_hari_ini,
//                 ],
//                 'keuangan' => [
//                     'hari_ini' => (int) $keuangan->hari_ini,
//                     'bulan_ini' => (int) $keuangan->bulan_ini,
//                     'total' => (int) $keuangan->total,
//                     'transaksi_bulan_ini' => (int) $keuangan->transaksi_bulan_ini,
//                 ],
//                 'chart' => $chart,
//                 'chart_keuangan' => $chartKeuangan,
//                 'scan_terbaru' => $scanTerbaru,
//                 'pengguna_terbaru' => $penggunaTerbaru,
//             ];
//         }
//     );

//     return Inertia::render('admin/dashboard', $data);
// }


}
