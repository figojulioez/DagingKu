import { Head, Link, router, usePage } from '@inertiajs/react';
import { Bell, LogOut, Menu, Search, X } from 'lucide-react';
import { PropsWithChildren, useEffect, useState } from 'react';

type SharedProps = {
    auth: { user: { name: string; email: string } };
    flash?: { success?: string | null; error?: string | null };
};

const navItems = [
    { label: 'Dashboard', href: '/admin', isActive: (url: string) => url === '/admin' || url.startsWith('/admin?') },
    { label: 'Validasi Resep', href: '/admin/resep', isActive: (url: string) => url.startsWith('/admin/resep') },
    { label: 'Penjualan', href: '/admin/penjualan', isActive: (url: string) => url.startsWith('/admin/penjualan') },
    { label: 'Pengguna', href: '/admin/users', isActive: (url: string) => url.startsWith('/admin/users') },
    { label: 'Keuangan', href: '/admin/keuangan', isActive: (url: string) => url.startsWith('/admin/keuangan') },
];

export default function AdminLayout({ title, children }: PropsWithChildren<{ title: string }>) {
    const page = usePage<SharedProps>();
    const { auth, flash } = page.props;
    const url = page.url;

    const [menuOpen, setMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [showFlash, setShowFlash] = useState(false);

    useEffect(() => {
        if (!flash?.success && !flash?.error) {
            setShowFlash(false);
            return;
        }
        setShowFlash(true);
        if (flash?.error) return;
        const timer = setTimeout(() => setShowFlash(false), 4000);
        return () => clearTimeout(timer);
    }, [flash]);

    useEffect(() => {
        if (!menuOpen && !profileOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMenuOpen(false);
                setProfileOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [menuOpen, profileOpen]);

    const initials = auth.user.name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase() ?? '')
        .join('');

    return (
        <div className="min-h-screen bg-[var(--color-surface-canvas)] text-[var(--color-ink-primary)]">
            <Head title={title} />

            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-zinc-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
            >
                Lewati ke konten utama
            </a>

            {/* Top Navigation Bar */}
            <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-[var(--color-surface-canvas)]/90 backdrop-blur-md">
                <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
                    {/* Brand */}
                    <Link href="/admin" className="flex items-center">
                        <span className="text-lg font-extrabold tracking-tight text-zinc-900">DagingKu</span>
                    </Link>

                    {/* Center Pill Navigation (Desktop) */}
                    <nav aria-label="Navigasi utama" className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-white p-1 shadow-xs lg:flex">
                        {navItems.map((item) => {
                            const active = item.isActive(url);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                                        active
                                            ? 'bg-zinc-900 text-white shadow-xs'
                                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Right Actions */}
                    <div className="flex items-center gap-2">
                        <Link
                            href="/admin/resep"
                            title="Validasi Resep"
                            aria-label="Validasi Resep"
                            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 sm:flex"
                        >
                            <Bell className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link
                            href="/admin/users"
                            title="Cari Pengguna"
                            aria-label="Cari Pengguna"
                            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 sm:flex"
                        >
                            <Search className="h-4 w-4" aria-hidden="true" />
                        </Link>

                        {/* User Avatar Dropdown */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setProfileOpen((v) => !v)}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white ring-2 ring-white transition-colors hover:bg-zinc-800"
                                title={auth.user.name}
                                aria-label={`Menu akun ${auth.user.name}`}
                                aria-expanded={profileOpen}
                                aria-haspopup="menu"
                            >
                                {initials || 'AD'}
                            </button>

                            {profileOpen && (
                                <>
                                    <div className="fixed inset-0 z-30" aria-hidden="true" onClick={() => setProfileOpen(false)} />
                                    <div
                                        role="menu"
                                        aria-label="Menu akun"
                                        className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-zinc-200 bg-white p-2 shadow-lg"
                                    >
                                        <div className="border-b border-zinc-100 px-3 py-2">
                                            <p className="truncate text-sm font-bold text-zinc-900">{auth.user.name}</p>
                                            <p className="truncate text-xs text-zinc-500">{auth.user.email}</p>
                                        </div>
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => router.post('/logout')}
                                            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                                        >
                                            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            Keluar
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Mobile Menu Button */}
                        <button
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 lg:hidden"
                            aria-label="Buka menu"
                            aria-expanded={menuOpen}
                        >
                            <Menu className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </header>

            {/* Mobile Drawer */}
            {menuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi admin">
                    <div className="absolute inset-0 bg-black/40" aria-hidden="true" onClick={() => setMenuOpen(false)} />
                    <div className="absolute inset-y-0 right-0 flex w-72 flex-col overflow-y-auto overscroll-contain bg-white p-5 shadow-xl">
                        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                            <span className="text-base font-extrabold text-zinc-900">Menu Admin</span>
                            <button
                                type="button"
                                onClick={() => setMenuOpen(false)}
                                aria-label="Tutup menu"
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>
                        <nav aria-label="Navigasi seluler" className="mt-4 flex-1 space-y-1">
                            {navItems.map((item) => {
                                const active = item.isActive(url);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        aria-current={active ? 'page' : undefined}
                                        onClick={() => setMenuOpen(false)}
                                        className={`block rounded-xl px-4 py-2.5 text-sm font-semibold ${
                                            active
                                                ? 'bg-zinc-900 text-white'
                                                : 'text-zinc-700 hover:bg-zinc-100'
                                        }`}
                                    >
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                        >
                            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Keluar
                        </button>
                    </div>
                </div>
            )}

            {/* Toast Flash Notification */}
            {showFlash && (flash?.success || flash?.error) && (
                <div
                    role={flash?.error ? 'alert' : 'status'}
                    aria-live={flash?.error ? 'assertive' : 'polite'}
                    className={`fixed right-4 top-20 z-50 flex max-w-sm items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
                        flash?.error ? 'bg-red-600' : 'bg-zinc-900'
                    }`}
                >
                    <span className="flex-1">{flash?.error || flash?.success}</span>
                    <button
                        type="button"
                        onClick={() => setShowFlash(false)}
                        aria-label="Tutup notifikasi"
                        className="shrink-0 rounded-lg p-0.5 text-white/80 hover:bg-white/10 hover:text-white"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            )}

            <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1360px] px-4 py-6 outline-none sm:px-6 lg:px-8">
                {children}
            </main>
        </div>
    );
}
