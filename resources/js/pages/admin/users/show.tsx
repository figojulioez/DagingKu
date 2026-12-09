import { Card, MasaPremium, Pagination, Paginator, StatusBadge, formatRupiah, formatTanggal, formatTanggalSaja } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { Link, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

type Props = {
    pengguna: {
        id: number;
        name: string;
        email: string;
        premium_aktif: boolean;
        premium_until: string | null;
        scan_limit: number;
        scan_terpakai: number;
        sisa: number | null;
        google: boolean;
        created_at: string | null;
    };
    riwayat: Paginator<{ id: number; jumlah: number; tanggal: string | null }>;
    pembayaran: {
        id: number;
        durasi_bulan: number;
        jumlah: number;
        dibayar_pada: string | null;
        berakhir: string | null;
        catatan: string | null;
    }[];
};

export default function UserShow({ pengguna, riwayat, pembayaran }: Props) {
    const form = useForm({ scan_limit: String(pengguna.scan_limit) });

    const persen =
        pengguna.scan_limit > 0 ? Math.min(100, Math.round((pengguna.scan_terpakai / pengguna.scan_limit) * 100)) : 100;

    const cabutPremium = () => {
        if (!window.confirm(`Cabut status Premium dari ${pengguna.name}? Akun kembali menjadi akun biasa.`)) return;

        router.patch(`/admin/users/${pengguna.id}/cabut-premium`, {}, { preserveScroll: true });
    };

    const simpanBatas = (e: FormEvent) => {
        e.preventDefault();
        form.patch(`/admin/users/${pengguna.id}/limit`, { preserveScroll: true });
    };

    return (
        <AdminLayout title={pengguna.name}>
            <Link
                href="/admin/users"
                className="text-sm font-semibold text-[var(--color-accent-solid)] hover:underline"
            >
                &larr; Kembali ke daftar pengguna
            </Link>

            <div className="mb-6 mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{pengguna.name}</h1>
                    <p className="text-sm text-zinc-500">{pengguna.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge premium={pengguna.premium_aktif} />
                    <Link
                        href={`/admin/penjualan?user=${pengguna.id}`}
                        className="rounded-xl bg-[var(--color-accent-solid)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)]"
                    >
                        {pengguna.premium_aktif ? 'Perpanjang Premium' : 'Aktifkan Premium'}
                    </Link>
                    {pengguna.premium_aktif && (
                        <button
                            type="button"
                            onClick={cabutPremium}
                            className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-100"
                        >
                            Cabut Premium
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card className="p-5 lg:col-span-2">
                    <h2 className="text-base font-bold text-zinc-900">Status dan kuota scan</h2>

                    {pengguna.premium_aktif ? (
                        <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                            <p className="text-sm text-zinc-800">
                                Akun Premium: scan <span className="font-bold">tanpa batas</span>. Sudah memakai{' '}
                                <span className="font-bold tabular-nums">{pengguna.scan_terpakai}</span> scan.
                            </p>
                            <p className="mt-2 text-sm text-zinc-800">
                                Masa berlaku: <MasaPremium premiumUntil={pengguna.premium_until} />
                            </p>
                        </div>
                    ) : (
                        <>
                            <p className="mt-3 text-sm text-zinc-800">
                                Terpakai <span className="font-bold tabular-nums">{pengguna.scan_terpakai}</span> dari{' '}
                                <span className="font-bold tabular-nums">{pengguna.scan_limit}</span> scan (sisa{' '}
                                <span className="font-bold tabular-nums">{pengguna.sisa ?? 0}</span>).
                            </p>
                            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-zinc-100">
                                <div
                                    className="h-full rounded-full bg-[var(--color-accent-solid)]"
                                    style={{ width: `${persen}%` }}
                                />
                            </div>
                        </>
                    )}

                    <form onSubmit={simpanBatas} className="mt-6 border-t border-zinc-200/70 pt-5">
                        <label htmlFor="scan_limit" className="text-sm font-semibold text-zinc-900">
                            Batas scan akun biasa
                        </label>
                        <div className="mt-2 flex gap-3">
                            <input
                                id="scan_limit"
                                type="number"
                                min={0}
                                value={form.data.scan_limit}
                                onChange={(e) => form.setData('scan_limit', e.target.value)}
                                aria-invalid={form.errors.scan_limit ? 'true' : undefined}
                                aria-describedby={form.errors.scan_limit ? 'scan-limit-error' : undefined}
                                className="w-32 rounded-xl border border-zinc-200 px-4 py-2.5 text-base tabular-nums focus:border-zinc-400 sm:text-sm"
                            />
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
                            >
                                Simpan
                            </button>
                        </div>
                        {form.errors.scan_limit && (
                            <p id="scan-limit-error" className="mt-2 text-sm text-red-600">
                                {form.errors.scan_limit}
                            </p>
                        )}
                        <p className="mt-2 text-xs text-zinc-500">Batas ini tidak berlaku selama akun Premium aktif.</p>
                    </form>
                </Card>

                <Card className="p-5">
                    <h2 className="text-base font-bold text-zinc-900">Informasi akun</h2>
                    <dl className="mt-3 space-y-3 text-sm">
                        <div>
                            <dt className="text-xs text-zinc-500">Metode login</dt>
                            <dd className="font-semibold text-zinc-900">{pengguna.google ? 'Google' : '-'}</dd>
                        </div>
                        <div>
                            <dt className="text-xs text-zinc-500">Terdaftar</dt>
                            <dd className="font-semibold tabular-nums text-zinc-900">
                                {formatTanggal(pengguna.created_at)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-zinc-500">ID pengguna</dt>
                            <dd className="font-semibold tabular-nums text-zinc-900">{pengguna.id}</dd>
                        </div>
                    </dl>
                </Card>
            </div>

            <Card className="mt-6 overflow-hidden">
                <div className="border-b border-zinc-200/70 px-5 py-4">
                    <h2 className="text-base font-bold text-zinc-900">Riwayat pembayaran</h2>
                </div>
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Riwayat pembayaran">
                    <table className="w-full min-w-[560px] text-left text-sm">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                            <tr>
                                <th className="px-5 py-3 font-semibold">Tanggal bayar</th>
                                <th className="px-5 py-3 font-semibold">Paket</th>
                                <th className="px-5 py-3 font-semibold">Jumlah</th>
                                <th className="px-5 py-3 font-semibold">Berlaku sampai</th>
                                <th className="px-5 py-3 font-semibold">Catatan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70">
                            {pembayaran.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-5 py-8 text-center text-zinc-500">
                                        Belum ada pembayaran.
                                    </td>
                                </tr>
                            )}
                            {pembayaran.map((t) => (
                                <tr key={t.id}>
                                    <td className="px-5 py-3 tabular-nums text-zinc-900">{formatTanggal(t.dibayar_pada)}</td>
                                    <td className="px-5 py-3 tabular-nums text-zinc-900">{t.durasi_bulan} bulan</td>
                                    <td className="px-5 py-3 font-semibold tabular-nums text-zinc-900">
                                        {formatRupiah(t.jumlah)}
                                    </td>
                                    <td className="px-5 py-3 tabular-nums text-zinc-900">
                                        {formatTanggalSaja(t.berakhir)}
                                    </td>
                                    <td className="px-5 py-3 text-zinc-500">{t.catatan ?? '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Card className="mt-6 overflow-hidden">
                <div className="border-b border-[#FFD5CC] px-5 py-4">
                    <h2 className="text-base font-bold text-[#3A1B14]">Riwayat scan</h2>
                </div>
                <table className="w-full text-left text-sm">
                    <thead className="bg-[#FFF3F0] text-xs uppercase tracking-wide text-[#9E5A50]">
                        <tr>
                            <th className="px-5 py-3 font-semibold">Tanggal scan</th>
                            <th className="px-5 py-3 font-semibold">Jumlah</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FFD5CC]">
                        {riwayat.data.length === 0 && (
                            <tr>
                                <td colSpan={2} className="px-5 py-8 text-center text-[#9E5A50]">
                                    Belum ada scan.
                                </td>
                            </tr>
                        )}
                        {riwayat.data.map((s) => (
                            <tr key={s.id}>
                                <td className="px-5 py-3 text-[#3A1B14]">{formatTanggal(s.tanggal)}</td>
                                <td className="px-5 py-3 font-semibold text-[#3A1B14]">{s.jumlah}x</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            <div className="mt-4">
                <Pagination links={riwayat.links} />
            </div>
        </AdminLayout>
    );
}
