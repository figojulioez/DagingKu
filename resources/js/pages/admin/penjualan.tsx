import { Card, MasaPremium, StatusBadge, formatRupiah, formatTanggal } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { router, useForm } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';

type Pengguna = {
    id: number;
    name: string;
    email: string;
    premium_aktif: boolean;
    premium_until: string | null;
};

type Paket = { id: number; nama: string; durasi_bulan: number; harga: number };

type TransaksiTerbaru = {
    id: number;
    user: string | null;
    paket: string;
    jumlah: number;
    dibayar_pada: string | null;
};

type Props = {
    pakets: Paket[];
    terpilih: Pengguna | null;
    hasil: Pengguna[];
    transaksi_terbaru: TransaksiTerbaru[];
};

export default function Penjualan({ pakets, terpilih: terpilihDariServer, hasil, transaksi_terbaru }: Props) {
    const [terpilih, setTerpilih] = useState<Pengguna | null>(terpilihDariServer);
    const [cari, setCari] = useState('');

    const form = useForm({
        paket_id: pakets[0]?.id ?? 0,
        jumlah: String(pakets[0]?.harga ?? 0),
        catatan: '',
    });

    // Sinkron setelah halaman dimuat ulang (misalnya setelah pembayaran tersimpan)
    useEffect(() => {
        setTerpilih(terpilihDariServer);
    }, [terpilihDariServer]);

    // Cari pengguna ke server (hanya mengambil data "hasil", halaman tidak dimuat ulang)
    useEffect(() => {
        if (cari.trim().length < 2) return;

        const timer = setTimeout(() => {
            router.get(
                '/admin/penjualan',
                { cari: cari.trim() },
                { only: ['hasil'], preserveState: true, preserveScroll: true, replace: true },
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [cari]);

    const pilihPaket = (p: Paket) => {
        form.setData((data) => ({ ...data, paket_id: p.id, jumlah: String(p.harga) }));
    };

    const paketDipilih = pakets.find((p) => p.id === form.data.paket_id);

    const kirim = (e: FormEvent) => {
        e.preventDefault();
        if (!terpilih || !paketDipilih) return;

        const pesan = `Aktifkan ${paketDipilih.nama} untuk ${terpilih.name} dan catat pembayaran ${formatRupiah(Number(form.data.jumlah) || 0)}?`;
        if (!window.confirm(pesan)) return;

        form.transform((data) => ({ ...data, user_id: terpilih.id }));
        form.post('/admin/penjualan', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('catatan', '');
                setCari('');
            },
        });
    };

    // WhatsApp Web memblokir iframe, jadi dibuka di jendela terpisah di sisi kiri layar
    const bukaWhatsApp = () => {
        const layar = window.screen as Screen & { availLeft?: number; availTop?: number };
        const lebar = Math.round(layar.availWidth * 0.6);
        const tinggi = layar.availHeight;
        const kiri = layar.availLeft ?? 0;
        const atas = layar.availTop ?? 0;

        const jendela = window.open(
            'https://web.whatsapp.com',
            'whatsapp-web',
            `popup=yes,width=${lebar},height=${tinggi},left=${kiri},top=${atas}`,
        );

        if (!jendela) {
            window.alert('Popup diblokir browser. Izinkan popup untuk situs ini, lalu coba lagi.');
            return;
        }
        jendela.focus();
    };

    const errorUser = (form.errors as Record<string, string | undefined>).user_id;

    return (
        <AdminLayout title="Penjualan">
            <div className="mb-6">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Penjualan</h1>
            </div>

            <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6">
                {/* WhatsApp Web */}
                <Card className="p-5">
                    <h2 className="text-base font-bold text-zinc-900">1. WhatsApp Web</h2>
                    <p className="mt-2 text-sm text-zinc-700">
                        WhatsApp tidak mengizinkan webnya ditampilkan di dalam halaman lain, jadi WhatsApp Web dibuka di
                        jendela terpisah yang menempati sisi kiri layar. Panel ini tetap di sisi kanan.
                    </p>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                            type="button"
                            onClick={bukaWhatsApp}
                            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                        >
                            Buka WhatsApp Web di sisi kiri
                        </button>
                        <p className="text-xs text-zinc-500">
                            Lalu tekan <span className="font-semibold text-zinc-700">Win + →</span> pada jendela panel ini agar
                            menempel di sisi kanan.
                        </p>
                    </div>
                </Card>

                {/* Aktivasi */}
                <Card className="p-5">
                    <h2 className="text-base font-bold text-zinc-900">2. Aktifkan Premium</h2>

                    <form onSubmit={kirim} className="mt-4 space-y-5">
                        {/* Pilih pengguna */}
                        <div>
                            <label htmlFor="cari-pengguna" className="text-sm font-semibold text-zinc-900">
                                Pengguna
                            </label>

                            {terpilih ? (
                                <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-bold text-zinc-900">{terpilih.name}</p>
                                        <p className="truncate text-xs text-zinc-500">{terpilih.email}</p>
                                        <p className="mt-1 text-xs text-zinc-700">
                                            {terpilih.premium_aktif ? (
                                                <>
                                                    Premium <MasaPremium premiumUntil={terpilih.premium_until} />. Paket baru menambah
                                                    masa aktif dari tanggal itu.
                                                </>
                                            ) : (
                                                'Akun biasa.'
                                            )}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <StatusBadge premium={terpilih.premium_aktif} />
                                        <button
                                            type="button"
                                            onClick={() => setTerpilih(null)}
                                            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100"
                                        >
                                            Ganti
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <input
                                        id="cari-pengguna"
                                        type="text"
                                        value={cari}
                                        onChange={(e) => setCari(e.target.value)}
                                        placeholder="Ketik nama atau email pengguna..."
                                        aria-invalid={errorUser ? 'true' : undefined}
                                        aria-describedby={errorUser ? 'error-user' : undefined}
                                        className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-base text-zinc-900 focus:border-zinc-400 sm:text-sm"
                                    />
                                    {cari.trim().length >= 2 && (
                                        <ul className="mt-2 divide-y divide-zinc-200/70 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                                            {hasil.length === 0 && (
                                                <li className="px-4 py-3 text-sm text-zinc-500">Tidak ada yang cocok.</li>
                                            )}
                                            {hasil.map((u) => (
                                                <li key={u.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setTerpilih(u);
                                                            setCari('');
                                                        }}
                                                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-50"
                                                    >
                                                        <span className="min-w-0">
                                                            <span className="block truncate text-sm font-semibold text-zinc-900">
                                                                {u.name}
                                                            </span>
                                                            <span className="block truncate text-xs text-zinc-500">{u.email}</span>
                                                        </span>
                                                        <StatusBadge premium={u.premium_aktif} />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </>
                            )}
                            {errorUser && (
                                <p id="error-user" className="mt-2 text-sm text-red-600">
                                    {errorUser}
                                </p>
                            )}
                        </div>

                        {/* Pilih paket */}
                        <div role="group" aria-labelledby="paket-label">
                            <span id="paket-label" className="text-sm font-semibold text-zinc-900">
                                Paket
                            </span>
                            {pakets.length === 0 ? (
                                <p className="mt-2 text-sm text-zinc-500">
                                    Belum ada paket aktif. Aktifkan paket di halaman Keuangan.
                                </p>
                            ) : (
                                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {pakets.map((p) => {
                                        const selected = form.data.paket_id === p.id;
                                        return (
                                            <button
                                                type="button"
                                                key={p.id}
                                                aria-pressed={selected}
                                                onClick={() => pilihPaket(p)}
                                                className={`rounded-xl border p-4 text-left transition-colors ${
                                                    selected
                                                        ? 'border-[var(--color-accent-solid)] bg-[var(--color-accent-soft)] ring-2 ring-[var(--color-accent-solid)]/20'
                                                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                                                }`}
                                            >
                                                <p className="text-sm font-bold text-zinc-900">{p.nama}</p>
                                                <p className="mt-1 text-xl font-extrabold tabular-nums text-[var(--color-accent-solid)]">
                                                    {formatRupiah(p.harga)}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            {form.errors.paket_id && <p className="mt-2 text-sm text-red-600">{form.errors.paket_id}</p>}
                        </div>

                        {/* Jumlah */}
                        <div>
                            <label htmlFor="jumlah" className="text-sm font-semibold text-zinc-900">
                                Jumlah dibayar (Rp)
                            </label>
                            <input
                                id="jumlah"
                                type="number"
                                min={0}
                                step={1000}
                                value={form.data.jumlah}
                                onChange={(e) => form.setData('jumlah', e.target.value)}
                                aria-invalid={form.errors.jumlah ? 'true' : undefined}
                                aria-describedby={form.errors.jumlah ? 'jumlah-error' : 'jumlah-hint'}
                                className="mt-2 w-full rounded-xl border border-zinc-200 px-4 py-2.5 text-base tabular-nums focus:border-zinc-400 sm:text-sm"
                            />
                            <p id="jumlah-hint" className="mt-1 text-xs text-zinc-500">
                                Terisi otomatis sesuai harga paket. Ubah jika pelanggan mendapat diskon atau membayar berbeda.
                            </p>
                            {form.errors.jumlah && (
                                <p id="jumlah-error" className="mt-1 text-sm text-red-600">
                                    {form.errors.jumlah}
                                </p>
                            )}
                        </div>

                        {/* Catatan */}
                        <div>
                            <label htmlFor="catatan" className="text-sm font-semibold text-zinc-900">
                                Catatan (opsional)
                            </label>
                            <input
                                id="catatan"
                                type="text"
                                value={form.data.catatan}
                                onChange={(e) => form.setData('catatan', e.target.value)}
                                placeholder="Misalnya: transfer BCA, bukti dikirim lewat WA"
                                aria-invalid={form.errors.catatan ? 'true' : undefined}
                                aria-describedby={form.errors.catatan ? 'catatan-error' : undefined}
                                className="mt-2 w-full rounded-xl border border-zinc-200 px-4 py-2.5 text-base text-zinc-900 focus:border-zinc-400 sm:text-sm"
                            />
                            {form.errors.catatan && (
                                <p id="catatan-error" className="mt-1 text-sm text-red-600">
                                    {form.errors.catatan}
                                </p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing || !terpilih || !paketDipilih}
                            className="w-full rounded-xl bg-[var(--color-accent-solid)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Aktifkan Premium dan Catat Pembayaran
                        </button>
                    </form>
                </Card>

                {/* Transaksi terbaru */}
                <Card className="p-5">
                    <h2 className="text-base font-bold text-zinc-900">Transaksi terbaru</h2>
                    {transaksi_terbaru.length === 0 ? (
                        <p className="mt-3 text-sm text-zinc-500">Belum ada transaksi.</p>
                    ) : (
                        <ul className="mt-3 divide-y divide-zinc-200/70">
                            {transaksi_terbaru.map((t) => (
                                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-zinc-900">{t.user ?? '-'}</p>
                                        <p className="text-xs text-zinc-500">{t.paket}</p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className="text-sm font-bold tabular-nums text-zinc-900">{formatRupiah(t.jumlah)}</p>
                                        <p className="text-xs tabular-nums text-zinc-500">{formatTanggal(t.dibayar_pada)}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>
        </AdminLayout>
    );
}
