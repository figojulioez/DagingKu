import { formatRupiah, formatTanggal, ringkasRupiah } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Link, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    Calendar,
    CreditCard,
    Lightbulb,
    ScanLine,
    Search,
    SlidersHorizontal,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

type Props = {
    stats: {
        total_pengguna: number;
        premium: number;
        segera_berakhir: number;
        total_scan: number;
        scan_hari_ini: number;
    };
    keuangan: { hari_ini: number; bulan_ini: number; total: number; transaksi_bulan_ini: number };
    resep: { pending: number; approved: number; rejected: number; total: number };
    chart: { tanggal: string; label: string; total: number }[];
    chart_keuangan: { bulan: string; label: string; total: number }[];
    scan_terbaru: { id: number; user: string | null; email: string | null; jumlah: number; tanggal: string | null }[];
    transaksi_terbaru: { id: number; user: string; email: string; jumlah: number; tanggal: string | null }[];
    pengguna_terbaru: { id: number; name: string; email: string; premium_aktif: boolean; created_at: string | null }[];
};

type SharedAuth = { auth: { user: { name: string } } };

function AreaTrendChart({
    points,
    formatValue,
}: {
    points: { label: string; value: number }[];
    formatValue: (v: number) => string;
}) {
    const [activeIdx, setActiveIdx] = useState<number>(() => {
        if (points.length === 0) return 0;
        let maxIdx = 0;
        points.forEach((p, i) => {
            if (p.value >= points[maxIdx].value) maxIdx = i;
        });
        return maxIdx;
    });

    const safePoints = points.length > 0 ? points : [{ label: '-', value: 0 }];
    const maxVal = Math.max(1, ...safePoints.map((p) => p.value));
    const width = 460;
    const height = 190;
    const padX = 20;
    const padTop = 30;
    const padBottom = 16;
    const usableH = height - padTop - padBottom;
    const stepX = safePoints.length > 1 ? (width - padX * 2) / (safePoints.length - 1) : 0;

    const coords = safePoints.map((p, i) => ({
        x: padX + i * stepX,
        y: padTop + usableH - (p.value / maxVal) * usableH,
        ...p,
    }));

    const linePath = coords
        .map((c, i) => {
            if (i === 0) return `M ${c.x} ${c.y}`;
            const prev = coords[i - 1];
            const cx = (prev.x + c.x) / 2;
            return `C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
        })
        .join(' ');

    const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padBottom} L ${coords[0].x} ${height - padBottom} Z`;
    const active = coords[Math.min(activeIdx, coords.length - 1)];

    return (
        <div className="mt-4">
            <div className="relative w-full">
                <svg viewBox={`0 0 ${width} ${height}`} className="h-48 w-full overflow-visible">
                    <defs>
                        <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.02" />
                        </linearGradient>
                        <linearGradient id="activeBarGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.05" />
                        </linearGradient>
                    </defs>

                    {/* Horizontal dashed grid */}
                    {[0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = padTop + usableH * (1 - ratio);
                        return (
                            <line
                                key={ratio}
                                x1={padX}
                                y1={y}
                                x2={width - padX}
                                y2={y}
                                stroke="#E4E4E7"
                                strokeDasharray="3 3"
                                strokeWidth="1"
                            />
                        );
                    })}

                    {/* Area & Curve */}
                    <path d={areaPath} fill="url(#trendAreaGrad)" />
                    <path d={linePath} fill="none" stroke="#4338CA" strokeWidth="2.5" strokeLinecap="round" />

                    {/* Highlight pillar */}
                    <rect
                        x={active.x - 12}
                        y={active.y}
                        width={24}
                        height={Math.max(4, height - padBottom - active.y)}
                        rx={8}
                        fill="url(#activeBarGrad)"
                    />
                    <circle cx={active.x} cy={active.y} r="5" fill="#4338CA" stroke="#FFFFFF" strokeWidth="2.5" />

                    {/* Clickable hit targets */}
                    {coords.map((c, i) => (
                        <circle
                            key={c.label + i}
                            cx={c.x}
                            cy={c.y}
                            r="16"
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setActiveIdx(i)}
                            onClick={() => setActiveIdx(i)}
                        />
                    ))}
                </svg>

                {/* Floating Value Pill */}
                <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-full bg-indigo-600 px-3 py-1 text-[11px] font-bold tabular-nums text-white shadow-md transition-[left,top]"
                    style={{
                        left: `${(active.x / width) * 100}%`,
                        top: `${Math.max(16, ((active.y - 8) / height) * 100)}%`,
                    }}
                >
                    {formatValue(active.value)}
                </div>
            </div>

            {/* X-Axis Labels */}
            <div className="mt-1 flex items-center justify-between px-2">
                {coords.map((c, i) => (
                    <button
                        key={c.label + i}
                        type="button"
                        onClick={() => setActiveIdx(i)}
                        className={`text-xs transition ${
                            i === activeIdx ? 'font-bold text-zinc-900' : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                    >
                        {c.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function Dashboard({
    stats,
    keuangan,
    resep,
    chart,
    chart_keuangan,
    scan_terbaru,
    transaksi_terbaru,
}: Props) {
    const { auth } = usePage<SharedAuth>().props;
    const [chartMode, setChartMode] = useState<'keuangan' | 'scan'>('keuangan');
    const [historyTab, setHistoryTab] = useState<'semua' | 'transaksi' | 'scan'>('semua');
    const [historySearch, setHistorySearch] = useState('');
    const [showSearchInput, setShowSearchInput] = useState(false);
    const [insightIndex, setInsightIndex] = useState(0);

    const angka = (n: number) => n.toLocaleString('id-ID');
    const firstName = auth.user.name.split(' ')[0] || auth.user.name;

    const rasioPremium =
        stats.total_pengguna > 0 ? Math.min(100, Math.round((stats.premium / stats.total_pengguna) * 100)) : 0;
    const rasioResepDisetujui =
        resep.total > 0 ? Math.min(100, Math.round((resep.approved / resep.total) * 100)) : 0;

    // 4-bar breakdown for bottom middle card (top 4 scan days)
    const breakdownBars = useMemo(() => {
        const sorted = [...chart].sort((a, b) => b.total - a.total).slice(0, 4);
        const totalSum = Math.max(
            1,
            sorted.reduce((acc, cur) => acc + cur.total, 0),
        );
        return sorted.map((item) => ({
            label: item.label,
            value: item.total,
            percent: Math.round((item.total / totalSum) * 100),
        }));
    }, [chart]);

    // Combined history list
    const historyItems = useMemo(() => {
        const list: {
            key: string;
            type: 'transaksi' | 'scan';
            title: string;
            subtitle: string;
            amountText: string;
            positive: boolean;
            statusLabel: string;
            statusTone: 'green' | 'amber';
            time: string | null;
        }[] = [];

        if (historyTab === 'semua' || historyTab === 'transaksi') {
            transaksi_terbaru.forEach((t) => {
                list.push({
                    key: `trx-${t.id}`,
                    type: 'transaksi',
                    title: t.user,
                    subtitle: formatTanggal(t.tanggal),
                    amountText: `+ ${formatRupiah(t.jumlah)}`,
                    positive: true,
                    statusLabel: 'Berhasil',
                    statusTone: 'green',
                    time: t.tanggal,
                });
            });
        }

        if (historyTab === 'semua' || historyTab === 'scan') {
            scan_terbaru.forEach((s) => {
                list.push({
                    key: `scan-${s.id}`,
                    type: 'scan',
                    title: s.user ?? 'Pengguna',
                    subtitle: formatTanggal(s.tanggal),
                    amountText: `${s.jumlah}x Scan`,
                    positive: false,
                    statusLabel: 'Selesai',
                    statusTone: 'amber',
                    time: s.tanggal,
                });
            });
        }

        const q = historySearch.trim().toLowerCase();
        return list
            .filter((item) => !q || item.title.toLowerCase().includes(q))
            .slice(0, 4);
    }, [historyTab, historySearch, transaksi_terbaru, scan_terbaru]);

    const insights = [
        resep.pending > 0
            ? `Ada ${angka(resep.pending)} resep baru yang menunggu validasi admin sebelum tampil di aplikasi.`
            : `Semua resep komunitas telah divalidasi (${angka(resep.approved)} resep aktif di aplikasi).`,
        `Pendapatan bulan ini mencapai ${formatRupiah(keuangan.bulan_ini)} dari ${angka(keuangan.transaksi_bulan_ini)} transaksi.`,
        `Tercatat ${angka(stats.scan_hari_ini)} scan hari ini dari total ${angka(stats.total_pengguna)} pengguna terdaftar.`,
    ];

    return (
        <AdminLayout title="Dashboard">
            {/* Greeting Row */}
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
                    Selamat datang kembali, {firstName}!
                </h1>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                        href="/admin/penjualan"
                        className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-2xs transition hover:bg-zinc-50"
                    >
                        <CreditCard className="h-3.5 w-3.5 text-zinc-500" />
                        Aktifkan Premium
                    </Link>
                    <Link
                        href="/admin/keuangan"
                        className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-2xs transition hover:bg-zinc-50"
                    >
                        <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                        6 bulan terakhir
                    </Link>
                </div>
            </div>

            {/* Row 1: 4 Unified KPI Cards */}
            <section className="rounded-3xl border border-zinc-200/70 bg-white shadow-xs">
                <div className="grid grid-cols-1 divide-y divide-zinc-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                    {/* KPI 1 */}
                    <div className="flex flex-col justify-between p-5 sm:p-6">
                        <span className="text-sm font-medium text-zinc-500">Total Pendapatan</span>
                        <p className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900 sm:text-4xl">
                            {formatRupiah(keuangan.total)}
                        </p>
                    </div>

                    {/* KPI 2 */}
                    <div className="flex flex-col justify-between p-5 sm:p-6">
                        <span className="text-sm font-medium text-zinc-500">Pendapatan Bulan Ini</span>
                        <p className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900 sm:text-4xl">
                            {formatRupiah(keuangan.bulan_ini)}
                        </p>
                    </div>

                    {/* KPI 3 */}
                    <div className="flex flex-col justify-between p-5 sm:p-6">
                        <span className="text-sm font-medium text-zinc-500">Pengguna Premium</span>
                        <p className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900 sm:text-4xl">
                            {angka(stats.premium)}
                            <span className="ml-1.5 text-base font-medium text-zinc-600">
                                / {angka(stats.total_pengguna)}
                            </span>
                        </p>
                    </div>

                    {/* KPI 4 */}
                    <div className="flex flex-col justify-between p-5 sm:p-6">
                        <span className="text-sm font-medium text-zinc-500">Resep Menunggu</span>
                        <Link
                            href="/admin/resep"
                            className="mt-3 block text-3xl font-extrabold tracking-tight tabular-nums text-zinc-900 transition-colors hover:text-[var(--color-accent-solid)] sm:text-4xl"
                        >
                            {angka(resep.pending)}
                            <span className="ml-1.5 text-base font-medium text-zinc-600">antrean</span>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Row 2: Trend Area Chart + Ringkasan + Pertumbuhan */}
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Combined Trend + Summary Card */}
                <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                        {/* Area Chart */}
                        <div className="md:col-span-7">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-zinc-900">
                                    {chartMode === 'keuangan' ? 'Tren Pendapatan' : 'Tren Scan Harian'}
                                </h2>
                                <div className="flex rounded-full border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setChartMode('keuangan')}
                                        className={`rounded-full px-3 py-1 transition ${
                                            chartMode === 'keuangan' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500'
                                        }`}
                                    >
                                        Bulanan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setChartMode('scan')}
                                        className={`rounded-full px-3 py-1 transition ${
                                            chartMode === 'scan' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500'
                                        }`}
                                    >
                                        7 Hari
                                    </button>
                                </div>
                            </div>

                            <AreaTrendChart
                                points={
                                    chartMode === 'keuangan'
                                        ? chart_keuangan.map((c) => ({ label: c.label, value: c.total }))
                                        : chart.map((c) => ({ label: c.label, value: c.total }))
                                }
                                formatValue={(v) => (chartMode === 'keuangan' ? `Rp ${ringkasRupiah(v)}` : `${angka(v)} scan`)}
                            />
                        </div>

                        {/* Stacked Summary */}
                        <div className="flex flex-col justify-between border-t border-zinc-100 pt-5 md:col-span-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                            <div className="flex items-center justify-between">
                                <h2 className="text-base font-bold text-zinc-900">Ringkasan Aktivitas</h2>
                                <Link
                                    href="/admin/keuangan"
                                    className="text-xs font-semibold text-zinc-600 hover:text-zinc-900"
                                >
                                    Detail
                                </Link>
                            </div>

                            <div className="mt-4 space-y-3">
                                <div className="flex items-center justify-between rounded-2xl bg-[#F7F8FA] p-3.5">
                                    <div>
                                        <p className="text-base font-bold text-zinc-900">{formatRupiah(keuangan.hari_ini)}</p>
                                        <p className="text-xs text-zinc-500">Pendapatan Hari Ini</p>
                                    </div>
                                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                                        {angka(keuangan.transaksi_bulan_ini)} bln ini
                                    </span>
                                </div>

                                <div className="flex items-center justify-between rounded-2xl bg-[#F7F8FA] p-3.5">
                                    <div>
                                        <p className="text-base font-bold text-zinc-900">{angka(stats.total_scan)}</p>
                                        <p className="text-xs text-zinc-500">Total Scan Daging</p>
                                    </div>
                                    <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                                        +{angka(stats.scan_hari_ini)} hari ini
                                    </span>
                                </div>

                                <div className="flex items-center justify-between rounded-2xl bg-[#F7F8FA] p-3.5">
                                    <div>
                                        <p className="text-base font-bold text-zinc-900">{angka(stats.total_pengguna)}</p>
                                        <p className="text-xs text-zinc-500">Total Pengguna</p>
                                    </div>
                                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                                        {rasioPremium}% premium
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Pertumbuhan Platform Card */}
                <div className="flex flex-col justify-between rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6 lg:col-span-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-zinc-900">Pertumbuhan Platform</h2>
                        <Link
                            href="/admin/users"
                            aria-label="Lihat daftar pengguna"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                        >
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>

                    <div className="mt-5 space-y-5">
                        {/* Progress 1: Rasio Premium */}
                        <div className="rounded-2xl bg-[#F7F8FA] p-4">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-zinc-600">Pengguna Premium</span>
                                <span className="font-bold text-zinc-900">
                                    {angka(stats.premium)} / {angka(stats.total_pengguna)}
                                </span>
                            </div>
                            <div className="mt-3 h-7 w-full overflow-hidden rounded-full bg-zinc-200/70 p-0.5">
                                <div
                                    className="flex h-full items-center justify-end rounded-full bg-gradient-to-r from-amber-400 to-[#FC4524] px-2 text-[11px] font-bold text-white transition-[width]"
                                    style={{ width: `${Math.max(18, rasioPremium)}%` }}
                                >
                                    {rasioPremium}%
                                </div>
                            </div>
                            <div className="mt-2 flex justify-between text-[10px] font-medium tabular-nums text-zinc-600">
                                <span>0</span>
                                <span>20</span>
                                <span>40</span>
                                <span>60</span>
                                <span>80</span>
                                <span>100</span>
                            </div>
                        </div>

                        {/* Progress 2: Resep Tervalidasi */}
                        <div className="rounded-2xl bg-[#F7F8FA] p-4">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-zinc-600">Resep Tervalidasi</span>
                                <span className="font-bold text-zinc-900">
                                    {angka(resep.approved)} / {angka(resep.total)}
                                </span>
                            </div>
                            <div className="mt-3 h-7 w-full overflow-hidden rounded-full bg-zinc-200/70 p-0.5">
                                <div
                                    className="flex h-full items-center justify-end rounded-full bg-gradient-to-r from-lime-400 to-emerald-600 px-2 text-[11px] font-bold text-white transition-[width]"
                                    style={{ width: `${Math.max(18, rasioResepDisetujui)}%` }}
                                >
                                    {rasioResepDisetujui}%
                                </div>
                            </div>
                            <div className="mt-2 flex justify-between text-[10px] font-medium tabular-nums text-zinc-600">
                                <span>0</span>
                                <span>20</span>
                                <span>40</span>
                                <span>60</span>
                                <span>80</span>
                                <span>100</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Row 3: Riwayat Terbaru + Distribusi Scan + Kartu Wawasan */}
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Riwayat Terbaru */}
                <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-zinc-900">Riwayat Aktivitas</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowSearchInput((v) => !v)}
                                aria-label="Cari riwayat aktivitas"
                                aria-expanded={showSearchInput}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                                title="Cari riwayat"
                            >
                                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setHistoryTab((prev) =>
                                        prev === 'semua' ? 'transaksi' : prev === 'transaksi' ? 'scan' : 'semua',
                                    )
                                }
                                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                {historyTab === 'semua' ? 'Semua' : historyTab === 'transaksi' ? 'Transaksi' : 'Scan'}
                            </button>
                        </div>
                    </div>

                    {showSearchInput && (
                        <input
                            type="text"
                            aria-label="Cari nama pengguna pada riwayat aktivitas"
                            value={historySearch}
                            onChange={(e) => setHistorySearch(e.target.value)}
                            placeholder="Cari nama pengguna..."
                            className="mt-3 w-full rounded-xl border border-zinc-200 px-3 py-2 text-base focus:border-indigo-500 sm:text-xs"
                        />
                    )}

                    <div className="mt-4 flex items-center justify-between text-xs text-zinc-600">
                        <span>Terbaru</span>
                        <span className="tabular-nums">{historyItems.length} aktivitas</span>
                    </div>

                    <div className="mt-2 divide-y divide-zinc-100">
                        {historyItems.length === 0 ? (
                            <p className="py-8 text-center text-sm text-zinc-600">Belum ada aktivitas tercatat.</p>
                        ) : (
                            historyItems.map((item) => (
                                <div key={item.key} className="flex items-center justify-between gap-3 py-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                                item.type === 'transaksi'
                                                    ? 'bg-emerald-50 text-emerald-600'
                                                    : 'bg-indigo-50 text-indigo-600'
                                            }`}
                                        >
                                            {item.type === 'transaksi' ? (
                                                <CreditCard className="h-4 w-4" />
                                            ) : (
                                                <ScanLine className="h-4 w-4" />
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-zinc-900">{item.title}</p>
                                            <p className="truncate text-xs text-zinc-600">{item.subtitle}</p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-3">
                                        <span
                                            className={`text-sm font-bold ${
                                                item.positive ? 'text-emerald-600' : 'text-zinc-900'
                                            }`}
                                        >
                                            {item.amountText}
                                        </span>
                                        <span
                                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                                item.statusTone === 'green'
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : 'bg-amber-50 text-amber-700'
                                            }`}
                                        >
                                            {item.statusLabel}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Distribusi Scan (4-column vertical gradient bars) */}
                <div className="flex flex-col justify-between rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6 lg:col-span-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-zinc-900">Puncak Scan Harian</h2>
                        <Link
                            href="/admin/users"
                            aria-label="Lihat detail scan pengguna"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                        >
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>

                    <div className="mt-6 grid grid-cols-4 items-end gap-3">
                        {breakdownBars.map((bar, idx) => {
                            const barColors = [
                                'from-indigo-600 to-indigo-400 text-white',
                                'from-indigo-200 to-indigo-50 text-indigo-900',
                                'from-zinc-200 to-zinc-100 text-zinc-800',
                                'from-zinc-100 to-zinc-50 text-zinc-700',
                            ];
                            const barHeight = Math.max(56, Math.round((bar.percent / Math.max(1, breakdownBars[0]?.percent ?? 1)) * 150));

                            return (
                                <div key={bar.label + idx} className="flex flex-col items-center gap-2">
                                    <div
                                        className={`flex w-full flex-col items-center justify-between rounded-2xl bg-gradient-to-b p-2.5 transition-colors ${barColors[idx] ?? barColors[3]}`}
                                        style={{ height: `${barHeight}px` }}
                                    >
                                        <span className="text-xs font-bold">{bar.percent}%</span>
                                        <span className="text-[11px] font-semibold opacity-90">{angka(bar.value)}</span>
                                    </div>
                                    <span className="text-[11px] font-medium text-zinc-500">{bar.label}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Kartu Wawasan (Insights) */}
                <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#FF7A45] via-[#FC4524] to-[#E1381B] p-6 text-white shadow-sm lg:col-span-3">
                    {/* Decorative subtle rings */}
                    <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full border border-white/20" />
                    <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full border border-white/15" />

                    <div className="relative flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                            <Lightbulb className="h-3.5 w-3.5" />
                            Wawasan
                        </span>
                        <Link
                            href="/admin/resep"
                            aria-label="Buka Validasi Resep"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-xs transition-colors hover:bg-white/30"
                            title="Buka Validasi Resep"
                        >
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>

                    <div className="relative my-6">
                        <p className="text-lg font-semibold leading-snug">{insights[insightIndex]}</p>
                    </div>

                    <div className="relative flex items-center gap-2">
                        {insights.map((_, i) => (
                            <button
                                key={i}
                                type="button"
                                onClick={() => setInsightIndex(i)}
                                aria-label={`Wawasan ${i + 1}`}
                                className={`h-1.5 rounded-full transition-[width,background-color] ${
                                    i === insightIndex ? 'w-8 bg-white' : 'w-4 bg-white/40 hover:bg-white/70'
                                }`}
                            />
                        ))}
                    </div>
                </div>
            </section>
        </AdminLayout>
    );
}
