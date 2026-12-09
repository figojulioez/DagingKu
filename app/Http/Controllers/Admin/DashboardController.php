<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Scan;
use App\Models\Transaksi;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $payload = Cache::remember('admin:dashboard:summary:v1', 15, function () {
            $now = now();
            $awalHari = $now->copy()->startOfDay();
            $awalBulan = $now->copy()->startOfMonth();
            $batasSegera = $now->copy()->addDays(7);

            // Gabungkan agregat pengguna menjadi 1 query
            $userAgg = User::query()
                ->where('role', Role::Pengguna->value)
                ->selectRaw(
                    'COUNT(*) as total_pengguna,
                    SUM(CASE WHEN is_premium = true AND (premium_until IS NULL OR premium_until > ?) THEN 1 ELSE 0 END) as premium,
                    SUM(CASE WHEN is_premium = true AND premium_until IS NOT NULL AND premium_until > ? AND premium_until <= ? THEN 1 ELSE 0 END) as segera_berakhir',
                    [$now, $now, $batasSegera]
                )
                ->first();

            // Gabungkan agregat scan menjadi 1 query
            $scanAgg = Scan::query()
                ->selectRaw(
                    'COALESCE(SUM(jumlah_scan), 0) as total_scan,
                    COALESCE(SUM(CASE WHEN tanggal_scan >= ? THEN jumlah_scan ELSE 0 END), 0) as scan_hari_ini',
                    [$awalHari]
                )
                ->first();

            // Gabungkan agregat transaksi menjadi 1 query
            $trxAgg = Transaksi::query()
                ->selectRaw(
                    'COALESCE(SUM(jumlah), 0) as total,
                    COALESCE(SUM(CASE WHEN dibayar_pada >= ? THEN jumlah ELSE 0 END), 0) as hari_ini,
                    COALESCE(SUM(CASE WHEN dibayar_pada >= ? THEN jumlah ELSE 0 END), 0) as bulan_ini,
                    SUM(CASE WHEN dibayar_pada >= ? THEN 1 ELSE 0 END) as transaksi_bulan_ini',
                    [$awalHari, $awalBulan, $awalBulan]
                )
                ->first();

            // Total scan per hari selama 7 hari terakhir
            $perHari = Scan::query()
                ->where('tanggal_scan', '>=', $now->copy()->subDays(6)->startOfDay())
                ->selectRaw('DATE(tanggal_scan) as hari, SUM(jumlah_scan) as total')
                ->groupBy('hari')
                ->pluck('total', 'hari');

            $chart = collect(range(6, 0))->map(function (int $i) use ($perHari, $now) {
                $tanggal = $now->copy()->subDays($i);

                return [
                    'tanggal' => $tanggal->toDateString(),
                    'label' => $tanggal->format('d/m'),
                    'total' => (int) $perHari->get($tanggal->toDateString(), 0),
                ];
            })->values();

            // Pendapatan per bulan selama 6 bulan terakhir (dikelompokkan di PHP agar cocok untuk MySQL maupun PostgreSQL)
            $perBulan = Transaksi::query()
                ->where('dibayar_pada', '>=', $awalBulan->copy()->subMonths(5))
                ->get(['jumlah', 'dibayar_pada'])
                ->groupBy(fn (Transaksi $t) => $t->dibayar_pada->format('Y-m'))
                ->map(fn ($grup) => (int) $grup->sum('jumlah'));

            $chartKeuangan = collect(range(5, 0))->map(function (int $i) use ($perBulan, $awalBulan) {
                $bulan = $awalBulan->copy()->subMonths($i);

                return [
                    'bulan' => $bulan->format('Y-m'),
                    'label' => $bulan->format('m/Y'),
                    'total' => (int) $perBulan->get($bulan->format('Y-m'), 0),
                ];
            })->values();

            $resepStats = ['pending' => 0, 'approved' => 0, 'rejected' => 0, 'total' => 0];
            try {
                $resepRows = DB::table('recipes')
                    ->selectRaw("COALESCE(status, 'pending') as status, COUNT(*) as total")
                    ->groupBy('status')
                    ->get();

                foreach ($resepRows as $row) {
                    $jumlah = (int) $row->total;
                    $resepStats['total'] += $jumlah;
                    if ($row->status === 'approved') {
                        $resepStats['approved'] += $jumlah;
                    } elseif ($row->status === 'rejected') {
                        $resepStats['rejected'] += $jumlah;
                    } else {
                        $resepStats['pending'] += $jumlah;
                    }
                }
            } catch (Throwable) {
                // Abaikan jika tabel recipes belum tersedia
            }

            return [
                'stats' => [
                    'total_pengguna' => (int) ($userAgg->total_pengguna ?? 0),
                    'premium' => (int) ($userAgg->premium ?? 0),
                    'segera_berakhir' => (int) ($userAgg->segera_berakhir ?? 0),
                    'total_scan' => (int) ($scanAgg->total_scan ?? 0),
                    'scan_hari_ini' => (int) ($scanAgg->scan_hari_ini ?? 0),
                ],
                'keuangan' => [
                    'hari_ini' => (int) ($trxAgg->hari_ini ?? 0),
                    'bulan_ini' => (int) ($trxAgg->bulan_ini ?? 0),
                    'total' => (int) ($trxAgg->total ?? 0),
                    'transaksi_bulan_ini' => (int) ($trxAgg->transaksi_bulan_ini ?? 0),
                ],
                'chart' => $chart,
                'chart_keuangan' => $chartKeuangan,
                'scan_terbaru' => Scan::with('user:id,name,email')
                    ->latest('tanggal_scan')
                    ->limit(5)
                    ->get()
                    ->map(fn (Scan $s) => [
                        'id' => $s->id,
                        'user' => $s->user?->name,
                        'email' => $s->user?->email,
                        'jumlah' => (int) $s->jumlah_scan,
                        'tanggal' => $s->tanggal_scan?->toIso8601String(),
                    ]),
                'resep' => $resepStats,
                'transaksi_terbaru' => Transaksi::with('user:id,name,email')
                    ->latest('dibayar_pada')
                    ->limit(4)
                    ->get()
                    ->map(fn (Transaksi $t) => [
                        'id' => $t->id,
                        'user' => $t->user?->name ?? 'Pengguna',
                        'email' => $t->user?->email ?? '-',
                        'jumlah' => (int) $t->jumlah,
                        'tanggal' => $t->dibayar_pada?->toIso8601String(),
                    ]),
                'pengguna_terbaru' => User::query()
                    ->where('role', Role::Pengguna->value)
                    ->latest()
                    ->limit(5)
                    ->get()
                    ->map(fn (User $u) => [
                        'id' => $u->id,
                        'name' => $u->name,
                        'email' => $u->email,
                        'premium_aktif' => $u->isPremiumActive(),
                        'created_at' => $u->created_at?->toIso8601String(),
                    ]),
            ];
        });

        return Inertia::render('admin/dashboard', $payload);
    }
}
