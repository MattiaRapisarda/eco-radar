'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Radar, Mail, Lock, User, ArrowRight, AlertCircle } from 'lucide-react';

export default function LoginPage() {
    const router = useRouter();
    const supabase = createClient();

    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [nickname, setNickname] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            if (isSignUp) {
                if (nickname.trim().length < 3) {
                    throw new Error('Il nickname deve avere almeno 3 caratteri.');
                }

                const { data: existing } = await supabase
                    .from('profiles')
                    .select('id')
                    .eq('nickname', nickname.trim())
                    .maybeSingle();

                if (existing) {
                    throw new Error('Questo nickname è già in uso. Scegline un altro.');
                }

                const { error: signUpError } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                    options: {
                        data: {
                            nickname: nickname.trim(),
                        },
                    },
                });

                if (signUpError) throw signUpError;
            } else {
                const { error: signInError } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password,
                });
                if (signInError) throw signInError;
            }

            router.push('/');
            router.refresh();
        } catch (err: unknown) {
            const msg =
                err && typeof err === 'object' && 'message' in err
                    ? String((err as { message: string }).message)
                    : 'Si è verificato un errore.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0B1310] text-[#F0FDF4] flex flex-col justify-center items-center p-4">
            <div className="w-full max-w-md bg-[#14221D]/90 backdrop-blur-md border border-[#233B32] rounded-2xl p-6 shadow-2xl">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-11 h-11 rounded-xl bg-[#00E676]/15 border border-[#00E676]/40 flex items-center justify-center text-[#00E676]">
                        <Radar className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">ECO-RADAR</h1>
                        <p className="text-xs text-[#94A3B8]">
                            {isSignUp ? 'Crea il tuo profilo esploratore' : 'Accedi al terminale di campo'}
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="mb-4 p-3 rounded-xl bg-[#FF5252]/15 border border-[#FF5252]/40 text-[#FF5252] text-sm flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {isSignUp && (
                        <div>
                            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                                Nickname Esploratore
                            </label>
                            <div className="relative">
                                <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                                <input
                                    type="text"
                                    required
                                    value={nickname}
                                    onChange={(e) => setNickname(e.target.value)}
                                    placeholder="es. SentinellaEtnea"
                                    className="w-full bg-[#0B1310] border border-[#233B32] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F0FDF4] focus:outline-none focus:border-[#00E676]"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                            Email
                        </label>
                        <div className="relative">
                            <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nome@esempio.it"
                                className="w-full bg-[#0B1310] border border-[#233B32] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F0FDF4] focus:outline-none focus:border-[#00E676]"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                            Password
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Minimo 6 caratteri"
                                className="w-full bg-[#0B1310] border border-[#233B32] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F0FDF4] focus:outline-none focus:border-[#00E676]"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#00E676] hover:bg-[#00c865] text-[#0B1310] font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition shadow-[0_0_20px_rgba(0,230,118,0.25)] disabled:opacity-50 cursor-pointer"
                    >
                        <span>{loading ? 'Elaborazione...' : isSignUp ? 'Registrati & Entra' : 'Accedi'}</span>
                        <ArrowRight className="w-4 h-4" />
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <button
                        type="button"
                        onClick={() => {
                            setIsSignUp(!isSignUp);
                            setError(null);
                        }}
                        className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
                    >
                        {isSignUp
                            ? 'Hai già un account? Accedi qui'
                            : 'Non hai ancora un account? Registrati ora'}
                    </button>
                </div>
            </div>
        </div>
    );
}