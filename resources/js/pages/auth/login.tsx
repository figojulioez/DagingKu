import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import InputError from '@/components/input-error';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const { data, setData, post, processing, errors, reset } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <div className="relative flex min-h-dvh flex-col overflow-hidden bg-white text-zinc-900">
            <Head title="Masuk" />

            {/* Background Landscape Illustration */}
            <div className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[58vh] select-none sm:h-[62vh]" aria-hidden="true">
                <img
                    src="/images/login-bg.webp"
                    alt=""
                    className="h-full w-full object-cover object-bottom"
                />
                <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-white via-white/85 to-transparent" />
            </div>

            {/* Top Bar */}
            <header className="relative z-10 mx-auto flex w-full max-w-[1360px] items-center justify-center px-4 py-5 sm:px-6 lg:px-8">
                <span className="text-lg font-extrabold tracking-tight text-zinc-900">DagingKu</span>
            </header>

            {/* Centered Login Card */}
            <main id="main-content" className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16 pt-4">
                <div className="w-full max-w-[400px] rounded-2xl border border-zinc-200/80 bg-white/95 p-7 shadow-lg backdrop-blur-xs sm:p-8">
                    <h1 className="text-center text-2xl font-bold tracking-tight text-zinc-900">Masuk</h1>

                    {status && (
                        <div
                            role="status"
                            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700"
                        >
                            {status}
                        </div>
                    )}

                    <form className="mt-6 flex flex-col gap-4" onSubmit={submit}>
                        <div className="grid gap-1.5">
                            <Label htmlFor="email" className="text-xs font-semibold text-zinc-700">
                                Alamat email
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                required
                                autoFocus
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder="admin@dagingku.id"
                                aria-invalid={errors.email ? 'true' : undefined}
                                className="h-10 rounded-xl border-zinc-200 bg-white text-base text-zinc-900 placeholder:text-zinc-400 sm:text-sm"
                            />
                            <InputError message={errors.email} />
                        </div>

                        <div className="grid gap-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password" className="text-xs font-semibold text-zinc-700">
                                    Kata sandi
                                </Label>
                                {canResetPassword && (
                                    <Link
                                        href={route('password.request')}
                                        className="text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900"
                                    >
                                        Lupa kata sandi?
                                    </Link>
                                )}
                            </div>
                            <Input
                                id="password"
                                type="password"
                                required
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                placeholder="••••••••"
                                aria-invalid={errors.password ? 'true' : undefined}
                                className="h-10 rounded-xl border-zinc-200 bg-white text-base text-zinc-900 placeholder:text-zinc-400 sm:text-sm"
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="flex items-center gap-2.5 pt-0.5">
                            <Checkbox
                                id="remember"
                                name="remember"
                                checked={data.remember}
                                onCheckedChange={(checked) => setData('remember', Boolean(checked))}
                            />
                            <Label htmlFor="remember" className="cursor-pointer text-xs font-medium text-zinc-600">
                                Ingat saya
                            </Label>
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            Masuk
                        </button>
                    </form>
                </div>
            </main>
        </div>
    );
}
