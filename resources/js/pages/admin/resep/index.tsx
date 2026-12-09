import { formatTanggal } from '@/components/admin/ui';
import AdminLayout from '@/layouts/admin-layout';
import { router } from '@inertiajs/react';
import { ArrowUpRight, Check, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

type RecipeStatus = 'pending' | 'approved' | 'rejected';

type RecipeItem = {
    id: string;
    rawId: number;
    title: string;
    image: string;
    youtubeUrl: string | null;
    category: string;
    area: string | null;
    cookTime: string;
    servings: string;
    ingredients: string[];
    instructions: string[];
    authorName: string;
    status: RecipeStatus;
    rejectionReason: string | null;
    reviewedAt: string | null;
    createdAt: string | null;
};

type Counts = {
    pending: number;
    approved: number;
    rejected: number;
    total: number;
};

type Props = {
    recipes: RecipeItem[];
    counts: Counts;
    filters: { status: 'pending' | 'approved' | 'rejected' | 'all'; search: string };
    apiError: string | null;
};

function RecipeStatusPill({ status }: { status: RecipeStatus }) {
    if (status === 'approved') {
        return (
            <span className="inline-flex rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                Disetujui
            </span>
        );
    }
    if (status === 'rejected') {
        return (
            <span className="inline-flex rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                Ditolak
            </span>
        );
    }
    return (
        <span className="inline-flex rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
            Menunggu
        </span>
    );
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase() ?? '')
        .join('') || 'U';
}

export default function ResepIndex({ recipes, counts, filters, apiError }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [detailRecipe, setDetailRecipe] = useState<RecipeItem | null>(null);
    const [rejectTarget, setRejectTarget] = useState<RecipeItem | null>(null);
    const [rejectReason, setRejectReason] = useState('');
    const [processingId, setProcessingId] = useState<number | null>(null);

    useEffect(() => {
        if (!detailRecipe && !rejectTarget) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (rejectTarget) setRejectTarget(null);
                else if (detailRecipe) setDetailRecipe(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [detailRecipe, rejectTarget]);

    const statusTabs: { key: Props['filters']['status']; label: string; count: number }[] = [
        { key: 'pending', label: 'Menunggu', count: counts.pending },
        { key: 'approved', label: 'Disetujui', count: counts.approved },
        { key: 'rejected', label: 'Ditolak', count: counts.rejected },
        { key: 'all', label: 'Semua', count: counts.total },
    ];

    const terapkanFilter = (nextStatus: Props['filters']['status'], nextSearch: string) => {
        router.get(
            '/admin/resep',
            {
                status: nextStatus,
                search: nextSearch || undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const onSearchSubmit = (e: FormEvent) => {
        e.preventDefault();
        terapkanFilter(filters.status, search);
    };

    const handleApprove = (recipe: RecipeItem) => {
        setProcessingId(recipe.rawId);
        router.patch(
            `/admin/resep/${recipe.rawId}/approve`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setProcessingId(null);
                    setDetailRecipe(null);
                },
            },
        );
    };

    const handleRejectSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!rejectTarget) return;

        setProcessingId(rejectTarget.rawId);
        router.patch(
            `/admin/resep/${rejectTarget.rawId}/reject`,
            { reason: rejectReason.trim() || null },
            {
                preserveScroll: true,
                onFinish: () => {
                    setProcessingId(null);
                    setRejectTarget(null);
                    setRejectReason('');
                    setDetailRecipe(null);
                },
            },
        );
    };

    const handleDelete = (recipe: RecipeItem) => {
        if (!window.confirm(`Hapus permanen resep "${recipe.title}"?`)) return;

        setProcessingId(recipe.rawId);
        router.delete(`/admin/resep/${recipe.rawId}`, {
            preserveScroll: true,
            onFinish: () => {
                setProcessingId(null);
                setDetailRecipe(null);
            },
        });
    };

    return (
        <AdminLayout title="Validasi Resep">
            {/* Header Row */}
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
                    Antrean Validasi Resep
                </h1>

                <form onSubmit={onSearchSubmit} className="flex items-center gap-2">
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                        <input
                            type="text"
                            aria-label="Cari judul atau pembuat resep"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari judul atau pembuat..."
                            className="w-full rounded-full border border-zinc-200/80 bg-white py-2 pl-9 pr-4 text-base text-zinc-800 focus:border-zinc-400 sm:w-64 sm:text-sm"
                        />
                    </div>
                    <button
                        type="submit"
                        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
                    >
                        Cari
                    </button>
                </form>
            </div>

            {apiError && (
                <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    <p className="font-bold">Koneksi Database Bermasalah</p>
                    <p className="mt-1">{apiError}</p>
                </div>
            )}

            {/* Pill Filter Tabs with Counts */}
            <div className="mb-6 flex flex-wrap items-center gap-2">
                {statusTabs.map((tab) => {
                    const active = filters.status === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => terapkanFilter(tab.key, search)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm transition ${
                                active
                                    ? 'border border-zinc-200/80 bg-white font-bold text-zinc-900 shadow-2xs'
                                    : 'font-medium text-zinc-500 hover:bg-white/60 hover:text-zinc-900'
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className="text-zinc-400">· {tab.count}</span>
                        </button>
                    );
                })}
            </div>

            {/* Card Grid */}
            {recipes.length === 0 ? (
                <div className="rounded-3xl border border-zinc-200/70 bg-white px-6 py-16 text-center shadow-xs">
                    <p className="text-base font-semibold text-zinc-800">Tidak ada resep pada filter ini</p>
                    <p className="mt-1 text-sm text-zinc-500">
                        Resep yang dikirim dari aplikasi mobile akan muncul di sini untuk divalidasi.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {recipes.map((recipe) => {
                        const busy = processingId === recipe.rawId;

                        return (
                            <div
                                key={recipe.id}
                                className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200/70 bg-white shadow-xs transition-shadow hover:shadow-sm"
                            >
                                {/* Gambar Resep di Atas */}
                                <div className="relative h-32 w-full bg-zinc-100">
                                    <button
                                        type="button"
                                        onClick={() => setDetailRecipe(recipe)}
                                        aria-label={`Buka detail resep ${recipe.title}`}
                                        className="block h-full w-full text-left"
                                    >
                                        <img
                                            src={recipe.image}
                                            alt={recipe.title}
                                            className="h-full w-full object-cover outline-1 -outline-offset-1 outline-black/10"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDetailRecipe(recipe)}
                                        aria-label={`Lihat detail resep ${recipe.title}`}
                                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 text-zinc-700 shadow-xs backdrop-blur-xs transition-colors hover:bg-zinc-900 hover:text-white"
                                        title="Lihat detail resep"
                                    >
                                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                </div>

                                {/* Detail Singkat di Bawah */}
                                <div className="flex flex-1 flex-col justify-between p-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-zinc-500">
                                            <span>
                                                #{recipe.rawId} • {recipe.category}
                                            </span>
                                            <span>{recipe.cookTime}</span>
                                        </div>

                                        <h3 className="mt-1 truncate text-sm font-bold text-zinc-900" title={recipe.title}>
                                            <button
                                                type="button"
                                                onClick={() => setDetailRecipe(recipe)}
                                                className="max-w-full truncate text-left transition-colors hover:text-[var(--color-accent-solid)]"
                                            >
                                                {recipe.title}
                                            </button>
                                        </h3>

                                        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-zinc-500">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[9px] font-bold text-indigo-700">
                                                    {getInitials(recipe.authorName)}
                                                </span>
                                                <span className="truncate font-medium text-zinc-700">
                                                    {recipe.authorName}
                                                </span>
                                            </div>
                                            <span className="shrink-0 text-[11px] text-zinc-400">
                                                {recipe.ingredients.length} bahan
                                            </span>
                                        </div>

                                        {recipe.status === 'rejected' && recipe.rejectionReason && (
                                            <p className="mt-2 truncate rounded-lg bg-red-50 px-2.5 py-1 text-[11px] text-red-700">
                                                Alasan: {recipe.rejectionReason}
                                            </p>
                                        )}
                                    </div>

                                    {/* Aksi Cepat */}
                                    <div className="mt-2.5 flex items-center gap-1.5 border-t border-zinc-100 pt-2.5">
                                        {recipe.status !== 'approved' && (
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => handleApprove(recipe)}
                                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                                            >
                                                <Check className="h-3.5 w-3.5" />
                                                Setujui
                                            </button>
                                        )}
                                        {recipe.status !== 'rejected' && (
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => {
                                                    setRejectTarget(recipe);
                                                    setRejectReason('');
                                                }}
                                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#FC4524] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#e63c1d] disabled:opacity-50"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                                Tolak
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleDelete(recipe)}
                                            title="Hapus Resep"
                                            aria-label={`Hapus resep ${recipe.title}`}
                                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal Detail Resep */}
            {detailRecipe && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="detail-recipe-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
                >
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <div className="mb-2 flex items-center gap-2">
                                    <span className="text-xs font-bold tabular-nums text-zinc-500">#{detailRecipe.rawId}</span>
                                    <RecipeStatusPill status={detailRecipe.status} />
                                </div>
                                <h2 id="detail-recipe-title" className="text-xl font-bold text-zinc-900">
                                    {detailRecipe.title}
                                </h2>
                                <p className="mt-0.5 text-sm text-zinc-500">
                                    Oleh {detailRecipe.authorName} • {detailRecipe.category} • {detailRecipe.cookTime} •{' '}
                                    {detailRecipe.servings} porsi
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailRecipe(null)}
                                aria-label="Tutup detail resep"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-500 hover:bg-zinc-100"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>

                        <img
                            src={detailRecipe.image}
                            alt={detailRecipe.title}
                            className="mt-4 h-56 w-full rounded-2xl object-cover outline-1 -outline-offset-1 outline-black/10"
                        />

                        {detailRecipe.youtubeUrl && (
                            <p className="mt-3 text-xs text-zinc-500">
                                Video:{' '}
                                <a
                                    href={detailRecipe.youtubeUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-indigo-600 underline"
                                >
                                    {detailRecipe.youtubeUrl}
                                </a>
                            </p>
                        )}

                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                            <div className="rounded-2xl bg-[#F7F8FA] p-4">
                                <h3 className="text-sm font-bold text-zinc-900">Bahan-bahan</h3>
                                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
                                    {detailRecipe.ingredients.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                            <div className="rounded-2xl bg-[#F7F8FA] p-4">
                                <h3 className="text-sm font-bold text-zinc-900">Langkah Memasak</h3>
                                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
                                    {detailRecipe.instructions.map((step, idx) => (
                                        <li key={idx}>{step}</li>
                                    ))}
                                </ol>
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-4">
                            {detailRecipe.status !== 'approved' && (
                                <button
                                    type="button"
                                    onClick={() => handleApprove(detailRecipe)}
                                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                                >
                                    Setujui & Publikasikan
                                </button>
                            )}
                            {detailRecipe.status !== 'rejected' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setRejectTarget(detailRecipe);
                                        setRejectReason('');
                                    }}
                                    className="rounded-xl bg-[#FC4524] px-4 py-2 text-sm font-bold text-white hover:bg-[#e63c1d]"
                                >
                                    Tolak Resep
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Tolak Resep */}
            {rejectTarget && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="reject-recipe-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={handleRejectSubmit}
                        className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl"
                    >
                        <h2 id="reject-recipe-title" className="text-lg font-bold text-zinc-900">
                            Tolak Resep
                        </h2>
                        <p className="mt-1 text-sm text-zinc-500">
                            Tolak resep <span className="font-semibold text-zinc-900">{rejectTarget.title}</span>?
                        </p>

                        <label htmlFor="reject-reason" className="mt-4 block text-xs font-semibold text-zinc-700">
                            Alasan Penolakan (Opsional)
                        </label>
                        <textarea
                            id="reject-reason"
                            rows={3}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Contoh: Foto tidak sesuai atau bahan kurang lengkap"
                            className="mt-1.5 w-full rounded-2xl border border-zinc-200 px-3 py-2 text-base text-zinc-900 focus:border-zinc-400 sm:text-sm"
                        />

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setRejectTarget(null)}
                                className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={processingId === rejectTarget.rawId}
                                className="rounded-xl bg-[#FC4524] px-4 py-2 text-sm font-bold text-white hover:bg-[#e63c1d] disabled:opacity-50"
                            >
                                Konfirmasi Tolak
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </AdminLayout>
    );
}
