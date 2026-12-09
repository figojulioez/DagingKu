import { Pagination, Paginator, formatRupiah } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { LaporanData, unduhLaporanExcel } from '@/lib/laporan-keuangan';
import { Link, router, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    Calendar,
    Download,
    Filter,
    Plus,
    Receipt,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

type Paket = { id: number; nama: string; durasi_bulan: number; harga: number; aktif: boolean };

type Baris = {
    id: number;
    user_id: number | null;
    user: string | null;
    email: string | null;
    durasi_bulan: number;
    jumlah: number;
    tanggal: string | null;
    waktu: string | null;
    berakhir: string | null;
    catatan: string | null;
};

type Harian = { tanggal: string; jumlah_transaksi: number; pendapatan: number };

type Props = {
    periode: { dari: string; sampai: string };
    stats: { pendapatan: number; jumlah_transaksi: number; rata_rata: number; total: number };
    harian: Harian[];
    transaksi: Paginator<Baris>;
    pakets: Paket[];
};

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function tanggalPendek(ymd: string | null): string {
    if (!ymd) return '-';
    const [y, m, d] = ymd.split('-').map(Number);
    return `${d} ${BULAN_PENDEK[m - 1]} ${y}`;
}

const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const PRESET: { label: string; rentang: () => [string, string] }[] = [
    {
        label: 'Hari ini',
        rentang: () => {
            const t = new Date();
            return [ymd(t), ymd(t)];
        },
    },
    {
        label: '7 hari terakhir',
        rentang: () => {
            const t = new Date();
            const s = new Date();
            s.setDate(t.getDate() - 6);
            return [ymd(s), ymd(t)];
        },
    },
    {
        label: 'Bulan ini',
        rentang: () => {
            const t = new Date();
            return [ymd(new Date(t.getFullYear(), t.getMonth(), 1)), ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0))];
        },
    },
    {
        label: 'Bulan lalu',
        rentang: () => {
            const t = new Date();
            return [ymd(new Date(t.getFullYear(), t.getMonth() - 1, 1)), ymd(new Date(t.getFullYear(), t.getMonth(), 0))];
        },
    },
];

function getInitials(name: string | null): string {
    if (!name) return 'U';
    return name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase() ?? '')
        .join('') || 'U';
}

function MiniSparkline({ values, dark = false }: { values: number[]; dark?: boolean }) {
    const pts = values.length > 1 ? values : [0, values[0] ?? 0, (values[0] ?? 0) * 0.8];
    const max = Math.max(1, ...pts);
    const w = 140;
    const h = 38;
    const step = w / Math.max(1, pts.length - 1);

    const coords = pts.map((v, i) => ({
        x: i * step,
        y: h - 6 - (v / max) * (h - 12),
    }));

    const line = coords
        .map((c, i) => {
            if (i === 0) return `M ${c.x} ${c.y}`;
            const prev = coords[i - 1];
            const cx = (prev.x + c.x) / 2;
            return `C ${cx} ${prev.y}, ${cx} ${c.y}, ${c.x} ${c.y}`;
        })
        .join(' ');

    const area = `${line} L ${coords[coords.length - 1].x} ${h} L 0 ${h} Z`;
    const gradId = dark ? 'sparkDark' : 'sparkLight';

    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-10 w-full overflow-visible">
            <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={dark ? '#60A5FA' : '#4F46E5'} stopOpacity={dark ? '0.35' : '0.22'} />
                    <stop offset="100%" stopColor={dark ? '#60A5FA' : '#4F46E5'} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gradId})`} />
            <path d={line} fill="none" stroke={dark ? '#60A5FA' : '#3730A3'} strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

function PaketRow({ paket }: { paket: Paket }) {
    const form = useForm({ harga: String(paket.harga), aktif: paket.aktif });

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        form.patch(`/admin/paket/${paket.id}`, { preserveScroll: true });
    };

    return (
        <form onSubmit={simpan} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-end">
            <div className="sm:w-44">
                <p className="text-sm font-bold text-zinc-900">{paket.nama}</p>
                <p className="text-xs text-zinc-500">{paket.durasi_bulan} bulan</p>
            </div>

            <div className="flex-1">
                <label htmlFor={`harga-${paket.id}`} className="text-xs font-semibold text-zinc-500">
                    Harga (Rp)
                </label>
                <input
                    id={`harga-${paket.id}`}
                    type="number"
                    min={0}
                    step={1000}
                    value={form.data.harga}
                    onChange={(e) => form.setData('harga', e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-base tabular-nums focus:border-indigo-500 sm:text-sm"
                />
                {form.errors.harga && <p className="mt-1 text-xs text-red-600">{form.errors.harga}</p>}
            </div>

            <label className="flex items-center gap-2 pb-2 text-sm text-zinc-700">
                <input
                    type="checkbox"
                    checked={form.data.aktif}
                    onChange={(e) => form.setData('aktif', e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                />
                Dijual
            </label>

            <button
                type="submit"
                disabled={form.processing}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
            >
                Simpan
            </button>
        </form>
    );
}

export default function Keuangan({ periode, stats, harian, transaksi, pakets }: Props) {
    const [dari, setDari] = useState(periode.dari);
    const [sampai, setSampai] = useState(periode.sampai);
    const [showFilter, setShowFilter] = useState(false);
    const [mengunduh, setMengunduh] = useState(false);
    const [galat, setGalat] = useState<string | null>(null);

    const terapkan = (nextDari: string, nextSampai: string) => {
        setDari(nextDari);
        setSampai(nextSampai);
        router.get('/admin/keuangan', { dari: nextDari, sampai: nextSampai }, { preserveState: true, replace: true });
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (dari && sampai) terapkan(dari, sampai);
    };

    const unduhExcel = async () => {
        setMengunduh(true);
        setGalat(null);

        try {
            const res = await fetch(
                `/admin/keuangan/ekspor?dari=${encodeURIComponent(periode.dari)}&sampai=${encodeURIComponent(periode.sampai)}`,
                { headers: { Accept: 'application/json' }, credentials: 'same-origin' },
            );

            if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
                throw new Error('Data laporan tidak bisa dimuat. Muat ulang halaman, lalu coba lagi.');
            }

            const data: LaporanData = await res.json();
            await unduhLaporanExcel(data);
        } catch (e) {
            setGalat(e instanceof Error ? e.message : 'Gagal membuat berkas Excel.');
        } finally {
            setMengunduh(false);
        }
    };

    // Ambil maksimal 10 hari terakhir (urut kronologis) untuk bar chart di Summary
    const barPoints = useMemo(() => {
        const kronologis = [...harian].reverse().slice(-10);
        const maxVal = Math.max(1, ...kronologis.map((h) => h.pendapatan));
        return kronologis.map((h) => ({
            ...h,
            heightPx: Math.max(18, Math.round((h.pendapatan / maxVal) * 110)),
        }));
    }, [harian]);

    const sparkPendapatan = useMemo(() => [...harian].reverse().map((h) => h.pendapatan), [harian]);
    const sparkTransaksi = useMemo(() => [...harian].reverse().map((h) => h.jumlah_transaksi), [harian]);

    return (
        <AdminLayout title="Keuangan">
            {/* Header Row */}
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Keuangan</h1>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setShowFilter((v) => !v)}
                        className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-2xs transition hover:bg-zinc-50"
                    >
                        <Filter className="h-3.5 w-3.5 text-zinc-500" />
                        Filter Periode
                    </button>

                    <button
                        type="button"
                        onClick={unduhExcel}
                        disabled={mengunduh}
                        className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-2xs transition hover:bg-zinc-50 disabled:opacity-60"
                    >
                        <Download className="h-3.5 w-3.5 text-zinc-500" />
                        {mengunduh ? 'Menyiapkan...' : 'Unduh Excel'}
                    </button>

                    <Link
                        href="/admin/penjualan"
                        className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Aktifkan Premium
                    </Link>
                </div>
            </div>

            {galat && (
                <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {galat}
                </div>
            )}

            {/* Collapsible Filter Periode */}
            {showFilter && (
                <div className="mb-5 rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs">
                    <form onSubmit={onSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-end">
                        <div>
                            <label htmlFor="dari" className="text-xs font-semibold text-zinc-500">
                                Dari tanggal
                            </label>
                            <input
                                id="dari"
                                type="date"
                                value={dari}
                                onChange={(e) => setDari(e.target.value)}
                                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-base focus:border-indigo-500 sm:text-sm"
                            />
                        </div>
                        <div>
                            <label htmlFor="sampai" className="text-xs font-semibold text-zinc-500">
                                Sampai tanggal
                            </label>
                            <input
                                id="sampai"
                                type="date"
                                value={sampai}
                                onChange={(e) => setSampai(e.target.value)}
                                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-base focus:border-indigo-500 sm:text-sm"
                            />
                        </div>
                        <button
                            type="submit"
                            className="rounded-xl bg-zinc-900 px-5 py-2 text-sm font-bold text-white hover:bg-zinc-800"
                        >
                            Terapkan
                        </button>

                        <div className="flex flex-wrap gap-1.5 lg:ml-auto">
                            {PRESET.map((p) => (
                                <button
                                    key={p.label}
                                    type="button"
                                    onClick={() => {
                                        const [a, b] = p.rentang();
                                        terapkan(a, b);
                                    }}
                                    className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </form>
                </div>
            )}

            {/* Main 2-Column Layout */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* LEFT COLUMN: Ringkasan + Mini Stats + Harga Paket */}
                <div className="space-y-5 lg:col-span-5">
                    {/* Card Ringkasan */}
                    <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-base font-bold text-zinc-900">Ringkasan</h2>
                                <p className="text-xs text-zinc-500">Pantau performa pendapatan periode ini.</p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1 text-xs font-semibold text-zinc-600">
                                <Calendar className="h-3 w-3" />
                                {harian.length} hari
                            </span>
                        </div>

                        {/* Inner Split Stat Box */}
                        <div className="mt-4 grid grid-cols-2 divide-x divide-zinc-100 rounded-2xl border border-zinc-100 bg-[#F7F8FA] p-4">
                            <div className="pr-3">
                                <p className="text-xs font-medium text-zinc-500">Pendapatan Periode</p>
                                <p className="mt-1 text-lg font-bold text-zinc-900 sm:text-xl">
                                    {formatRupiah(stats.pendapatan)}
                                </p>
                            </div>
                            <div className="pl-4">
                                <p className="text-xs font-medium text-zinc-500">Total Seluruh Waktu</p>
                                <p className="mt-1 text-lg font-bold text-zinc-900 sm:text-xl">
                                    {formatRupiah(stats.total)}
                                </p>
                            </div>
                        </div>

                        {/* Rounded Pill Bar Chart */}
                        <div className="mt-5 rounded-2xl bg-[#F7F8FA] p-4">
                            {barPoints.length === 0 ? (
                                <p className="py-10 text-center text-xs text-zinc-400">
                                    Belum ada transaksi pada periode ini.
                                </p>
                            ) : (
                                <div className="flex h-36 items-end justify-between gap-2">
                                    {barPoints.map((b, idx) => {
                                        const isAccent = idx % 2 === 1;
                                        return (
                                            <div key={b.tanggal} className="group flex flex-1 flex-col items-center gap-1.5">
                                                <div
                                                    title={`${tanggalPendek(b.tanggal)}: ${formatRupiah(b.pendapatan)}`}
                                                    className={`w-full max-w-8 rounded-xl transition-colors ${
                                                        isAccent
                                                            ? 'bg-indigo-600 group-hover:bg-indigo-700'
                                                            : 'bg-indigo-100 group-hover:bg-indigo-200'
                                                    }`}
                                                    style={{ height: `${b.heightPx}px` }}
                                                />
                                                <span className="text-[10px] font-medium text-zinc-400">
                                                    {b.tanggal.slice(8)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 2 Side-by-Side Mini Stat Cards */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                                <TrendingUp className="h-3.5 w-3.5 text-zinc-400" />
                                Rata-rata Transaksi
                            </div>
                            <p className="mt-3 text-xl font-bold text-zinc-900 sm:text-2xl">
                                {formatRupiah(stats.rata_rata)}
                            </p>
                        </div>

                        <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                                <Receipt className="h-3.5 w-3.5 text-zinc-400" />
                                Jumlah Transaksi
                            </div>
                            <p className="mt-3 text-xl font-bold text-zinc-900 sm:text-2xl">
                                {stats.jumlah_transaksi.toLocaleString('id-ID')}
                            </p>
                        </div>
                    </div>

                    {/* Pengaturan Harga Paket Langganan */}
                    <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6">
                        <h2 className="text-base font-bold text-zinc-900">Harga Paket Langganan</h2>
                        <p className="mt-0.5 text-xs text-zinc-500">
                            Atur harga paket yang tampil saat aktivasi premium.
                        </p>
                        <div className="mt-2 divide-y divide-zinc-100">
                            {pakets.map((paket) => (
                                <PaketRow key={paket.id} paket={paket} />
                            ))}
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN: Aktivitas + Riwayat Transaksi */}
                <div className="flex flex-col gap-5 lg:col-span-7">
                    {/* Card Aktivitas (3 Mini Sparkline Cards: 2 Light + 1 Dark) */}
                    <div className="rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6">
                        <div className="flex items-start justify-between">
                            <div>
                                <h2 className="text-base font-bold text-zinc-900">Aktivitas Keuangan</h2>
                                <p className="text-xs text-zinc-500">Ringkasan pemasukan & volume transaksi.</p>
                            </div>
                            <Link
                                href="/admin/penjualan"
                                aria-label="Buka Penjualan"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                                title="Buka Penjualan"
                            >
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {/* Light 1 */}
                            <div className="rounded-2xl border border-zinc-100 bg-[#F7F8FA] p-4">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                                    <Wallet className="h-3.5 w-3.5 text-indigo-600" />
                                    Pendapatan
                                </div>
                                <p className="mt-2 text-lg font-bold text-zinc-900">{formatRupiah(stats.pendapatan)}</p>
                                <MiniSparkline values={sparkPendapatan} />
                            </div>

                            {/* Light 2 */}
                            <div className="rounded-2xl border border-zinc-100 bg-[#F7F8FA] p-4">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                                    <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                                    Transaksi
                                </div>
                                <p className="mt-2 text-lg font-bold text-zinc-900">
                                    {stats.jumlah_transaksi.toLocaleString('id-ID')}x
                                </p>
                                <MiniSparkline values={sparkTransaksi} />
                            </div>

                            {/* Dark Navy Card */}
                            <div className="rounded-2xl bg-[#0F172A] p-4 text-white">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                                    <TrendingUp className="h-3.5 w-3.5 text-blue-400" />
                                    Total Akumulasi
                                </div>
                                <p className="mt-2 text-lg font-bold text-white">{formatRupiah(stats.total)}</p>
                                <MiniSparkline values={sparkPendapatan} dark />
                            </div>
                        </div>
                    </div>

                    {/* Card Riwayat Transaksi */}
                    <div className="flex flex-1 flex-col rounded-3xl border border-zinc-200/70 bg-white p-5 shadow-xs sm:p-6">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold text-zinc-900">Riwayat Transaksi</h2>
                                <p className="text-xs text-zinc-500">Daftar pembayaran langganan premium pengguna.</p>
                            </div>
                            <span className="text-xs font-semibold tabular-nums text-zinc-500">
                                {transaksi.total} transaksi
                            </span>
                        </div>

                        <div className="flex-1 overflow-x-auto" tabIndex={0} role="region" aria-label="Riwayat transaksi">
                            <table className="w-full min-w-[600px] text-left text-sm">
                                <thead className="border-b border-zinc-100 text-xs font-medium text-zinc-500">
                                    <tr>
                                        <th className="pb-3 font-medium">Pengguna</th>
                                        <th className="pb-3 font-medium">ID</th>
                                        <th className="pb-3 font-medium">Paket</th>
                                        <th className="pb-3 font-medium">Tanggal</th>
                                        <th className="pb-3 text-right font-medium">Jumlah</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                    {transaksi.data.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="py-12 text-center text-sm text-zinc-500">
                                                Belum ada transaksi pada periode ini.
                                            </td>
                                        </tr>
                                    )}
                                    {transaksi.data.map((b) => (
                                        <tr key={b.id} className="hover:bg-zinc-50/70">
                                            <td className="py-3.5 pr-3">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                                                        {getInitials(b.user)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-semibold text-zinc-900">
                                                            {b.user ?? '(akun dihapus)'}
                                                        </p>
                                                        {b.email && (
                                                            <p className="truncate text-[11px] text-zinc-500">{b.email}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3.5 pr-3 text-xs font-medium tabular-nums text-zinc-500">#{b.id}</td>
                                            <td className="py-3.5 pr-3">
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                                                    {b.durasi_bulan} bln
                                                </span>
                                            </td>
                                            <td className="py-3.5 pr-3 text-xs tabular-nums text-zinc-500">
                                                {tanggalPendek(b.tanggal)} {b.waktu ? `• ${b.waktu}` : ''}
                                            </td>
                                            <td className="py-3.5 text-right font-bold tabular-nums text-emerald-600">
                                                +{formatRupiah(b.jumlah)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="mt-auto flex flex-col items-start justify-between gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center">
                            <p className="text-xs tabular-nums text-zinc-500">
                                {transaksi.total > 0
                                    ? `Menampilkan ${transaksi.from}-${transaksi.to} dari ${transaksi.total} transaksi`
                                    : ''}
                            </p>
                            <Pagination links={transaksi.links} />
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
