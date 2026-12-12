'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
    Compass,
    Mail,
    Lock,
    User,
    ArrowRight,
    AlertCircle,
    ArrowLeft,
    Eye,
    EyeOff,
    CheckCircle2,
    Sparkles,
} from 'lucide-react';

export default function LoginPage() {
    const router = useRouter();
    const supabase = createClient();

    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [nickname, setNickname] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [infoMessage, setInfoMessage] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setInfoMessage(null);

        try {
            if (isSignUp) {
                const cleanNickname = nickname.trim();
                if (cleanNickname.length < 3) {
                    throw new Error('Il nome Esploratore deve contenere almeno 3 caratteri.');
                }

                const { data: existing } = await supabase
                    .from('profiles')
                    .select('id')
                    .eq('nickname', cleanNickname)
                    .maybeSingle();

                if (existing) {
                    throw new Error('Questo nome Esploratore è già in uso. Scegline un altro.');
                }

                const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                    options: {
                        data: {
                            nickname: cleanNickname,
                        },
                    },
                });

                if (signUpError) throw signUpError;

                // Se Supabase richiede la conferma via email prima di aprire la sessione
                if (signUpData.user && !signUpData.session) {
                    setInfoMessage(
                        'Passaporto creato! Controlla la tua casella email e clicca sul link di conferma per iniziare la spedizione.'
                    );
                    setIsSignUp(false);
                    setPassword('');
                    return;
                }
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
                    : 'Si è verificato un errore durante l’operazione.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] flex flex-col justify-between p-4">
            {/* Barra superiore di rientro */}
            <header className="max-w-md w-full mx-auto pt-1 flex items-center justify-between">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3EFE6] border border-[#E2DDD2] text-[#17261E] text-xs font-bold px-3 py-2 rounded-xl transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#1E6F46]" />
                    <span>Torna alla Guida</span>
                </Link>

                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1E6F46]">
                    <Sparkles className="w-3.5 h-3.5" />
                    101 Specie Eco-Dex
                </span>
            </header>

            {/* Tesserino Accesso / Passaporto Spedizione */}
            <main className="w-full max-w-md mx-auto my-auto py-6">
                <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 shadow-[0_10px_28px_rgba(23,38,30,0.08)] space-y-5">
                    {/* Intestazione */}
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-[#E6F4EC] border-2 border-[#1E6F46] flex items-center justify-center text-[#1E6F46] shrink-0">
                            <Compass className="w-6 h-6 stroke-[2.3]" />
                        </div>
                        <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1E6F46] block">
                                Passaporto Spedizione
                            </span>
                            <h1 className="text-xl font-black text-[#17261E] tracking-tight leading-tight">
                                Eco-Radar
                            </h1>
                            <p className="text-xs text-[#5C6B63]">
                                {isSignUp
                                    ? 'Registra il tuo profilo per catalogare e bonificare'
                                    : 'Accedi per riprendere le tue esplorazioni sul campo'}
                            </p>
                        </div>
                    </div>

                    {/* Segment Control Accedi / Registrati */}
                    <div className="grid grid-cols-2 bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl p-1 gap-1">
                        <button
                            type="button"
                            onClick={() => {
                                setIsSignUp(false);
                                setError(null);
                                setInfoMessage(null);
                            }}
                            className={`py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${!isSignUp
                                    ? 'bg-white text-[#1E6F46] shadow-2xs'
                                    : 'text-[#5C6B63] hover:text-[#17261E]'
                                }`}
                        >
                            Accedi
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setIsSignUp(true);
                                setError(null);
                                setInfoMessage(null);
                            }}
                            className={`py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${isSignUp
                                    ? 'bg-white text-[#1E6F46] shadow-2xs'
                                    : 'text-[#5C6B63] hover:text-[#17261E]'
                                }`}
                        >
                            Crea Passaporto
                        </button>
                    </div>

                    {error && (
                        <div className="p-3 rounded-2xl bg-[#FEE2E2] border border-[#D93848]/30 text-[#D93848] text-xs font-semibold flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {infoMessage && (
                        <div className="p-3 rounded-2xl bg-[#E6F4EC] border border-[#1E6F46]/30 text-[#1E6F46] text-xs font-semibold flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{infoMessage}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {isSignUp && (
                            <div>
                                <label className="block text-[11px] font-bold text-[#17261E] mb-1.5">
                                    Nome Esploratore *
                                </label>
                                <div className="relative">
                                    <User className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        required
                                        maxLength={24}
                                        value={nickname}
                                        onChange={(e) => setNickname(e.target.value)}
                                        placeholder="es. SentinellaEtnea"
                                        className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold text-[#17261E] placeholder:text-[#5C6B63]/60 focus:outline-none"
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-[11px] font-bold text-[#17261E] mb-1.5">
                                Indirizzo Email *
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="esploratore@esempio.it"
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold text-[#17261E] placeholder:text-[#5C6B63]/60 focus:outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[11px] font-bold text-[#17261E]">
                                    Password *
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C6B63] hover:text-[#17261E] cursor-pointer"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-3.5 h-3.5" />
                                    ) : (
                                        <Eye className="w-3.5 h-3.5" />
                                    )}
                                    <span>{showPassword ? 'Nascondi' : 'Mostra'}</span>
                                </button>
                            </div>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    minLength={6}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Minimo 6 caratteri"
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold text-[#17261E] placeholder:text-[#5C6B63]/60 focus:outline-none"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold py-3.5 rounded-2xl text-xs flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                            <span>
                                {loading
                                    ? 'Preparazione zaino...'
                                    : isSignUp
                                        ? 'Crea Passaporto & Inizia'
                                        : 'Entra sul Campo'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </form>

                    {/* Nota informativa */}
                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3 text-[11px] text-[#5C6B63] leading-relaxed text-center">
                        Con il tuo Passaporto puoi registrare le{' '}
                        <strong className="text-[#17261E]">1ª Scoperte</strong>, verificare le{' '}
                        <strong className="text-[#17261E]">bonifiche sul posto</strong> (+100 XP) e
                        partecipare ai <strong className="text-[#17261E]">Clean Raid</strong>.
                    </div>
                </div>
            </main>

            <footer className="max-w-md w-full mx-auto pb-2 text-center text-[11px] text-[#5C6B63]">
                Eco-Radar • Tutela ambientale partecipativa
            </footer>
        </div>
    );
}