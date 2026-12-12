'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Profile, TrashReport } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import { calculateLevelInfo, getUserBadges, getEffectiveStreak } from '@/lib/gamification';
import {
    Compass,
    Flame,
    BookOpen,
    Flag,
    Camera,
    Award,
    Pencil,
    Check,
    X,
    LogOut,
    ChevronRight,
    ShieldCheck,
    Sparkles,
    MapPin,
    Mail,
    Lock,
    Eye,
    EyeOff,
    Trash2,
    AlertTriangle,
} from 'lucide-react';

interface UserDexEntry {
    species_id: string;
    found_count: number;
    last_photo_url?: string | null;
    first_found_at: string;
    codex_species?: {
        dex_number: number;
        name: string;
        category: string;
        rarity: string;
    };
}

export default function ProfileClient() {
    const supabase = createClient();
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [userEmail, setUserEmail] = useState<string>('');
    const [profile, setProfile] = useState<Profile | null>(null);
    const [unlockedCount, setUnlockedCount] = useState(0);
    const [totalSpeciesCount, setTotalSpeciesCount] = useState(101);
    const [reportsCount, setReportsCount] = useState(0);
    const [raidsCount, setRaidsCount] = useState(0);
    const [recentDiscoveries, setRecentDiscoveries] = useState<UserDexEntry[]>([]);
    const [recentReports, setRecentReports] = useState<TrashReport[]>([]);

    // Stato modifica nickname
    const [isEditingName, setIsEditingName] = useState(false);
    const [nicknameInput, setNicknameInput] = useState('');
    const [savingName, setSavingName] = useState(false);

    // Stato cambio Email
    const [newEmail, setNewEmail] = useState('');
    const [updatingEmail, setUpdatingEmail] = useState(false);
    const [emailFeedback, setEmailFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
        null
    );

    // Stato cambio Password
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [updatingPassword, setUpdatingPassword] = useState(false);
    const [passwordFeedback, setPasswordFeedback] = useState<{
        type: 'ok' | 'err';
        text: string;
    } | null>(null);

    // Stato Elimina Account
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    useEffect(() => {
        async function loadProfileData() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                if (!user) {
                    router.push('/login');
                    return;
                }

                setUserEmail(user.email || '');

                const [profRes, dexRes, reportsRes, completedRaidsRes, speciesCountRes] =
                    await Promise.all([
                        supabase.from('profiles').select('*').eq('id', user.id).single(),
                        supabase
                            .from('user_dex')
                            .select(
                                'species_id, found_count, last_photo_url, first_found_at, codex_species(dex_number, name, category, rarity)'
                            )
                            .eq('user_id', user.id)
                            .order('first_found_at', { ascending: false }),
                        supabase
                            .from('trash_reports')
                            .select('*, codex_species(*)')
                            .eq('user_id', user.id)
                            .order('created_at', { ascending: false }),
                        // Conta solo i Clean Raid effettivamente conclusi e confermati
                        supabase
                            .from('raid_participants')
                            .select('raid_id, clean_raids!inner(status)', {
                                count: 'exact',
                                head: true,
                            })
                            .eq('user_id', user.id)
                            .eq('clean_raids.status', 'completed'),
                        supabase
                            .from('codex_species')
                            .select('*', { count: 'exact', head: true }),
                    ]);

                if (profRes.data) {
                    const p = profRes.data as Profile;
                    setProfile(p);
                    setNicknameInput(p.nickname || '');
                }

                if (dexRes.data) {
                    const entries = dexRes.data as unknown as UserDexEntry[];
                    setUnlockedCount(entries.length);
                    setRecentDiscoveries(entries.slice(0, 4));
                }

                if (reportsRes.data) {
                    const reps = reportsRes.data as TrashReport[];
                    setReportsCount(reps.length);
                    setRecentReports(reps.slice(0, 3));
                }

                setRaidsCount(completedRaidsRes.count || 0);

                if (typeof speciesCountRes.count === 'number' && speciesCountRes.count > 0) {
                    setTotalSpeciesCount(speciesCountRes.count);
                }
            } finally {
                setLoading(false);
            }
        }

        loadProfileData();
    }, [supabase, router]);

    const handleSaveNickname = async () => {
        if (!profile || !nicknameInput.trim()) return;
        setSavingName(true);
        try {
            const cleanName = nicknameInput.trim().slice(0, 24);
            const { error } = await supabase
                .from('profiles')
                .update({ nickname: cleanName })
                .eq('id', profile.id);

            if (!error) {
                setProfile({ ...profile, nickname: cleanName });
                setIsEditingName(false);
            }
        } finally {
            setSavingName(false);
        }
    };

    const handleUpdateEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        setEmailFeedback(null);
        const trimmed = newEmail.trim();
        if (!trimmed || trimmed === userEmail) {
            setEmailFeedback({ type: 'err', text: 'Inserisci un nuovo indirizzo email valido.' });
            return;
        }

        setUpdatingEmail(true);
        try {
            const { error } = await supabase.auth.updateUser({ email: trimmed });
            if (error) {
                setEmailFeedback({ type: 'err', text: error.message });
            } else {
                setEmailFeedback({
                    type: 'ok',
                    text: 'Controlla la posta: abbiamo inviato un link di conferma al nuovo indirizzo.',
                });
                setNewEmail('');
            }
        } finally {
            setUpdatingEmail(false);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordFeedback(null);

        if (newPassword.length < 6) {
            setPasswordFeedback({
                type: 'err',
                text: 'La password deve contenere almeno 6 caratteri.',
            });
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordFeedback({ type: 'err', text: 'Le due password non coincidono.' });
            return;
        }

        setUpdatingPassword(true);
        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) {
                setPasswordFeedback({ type: 'err', text: error.message });
            } else {
                setPasswordFeedback({ type: 'ok', text: 'Password aggiornata con successo.' });
                setNewPassword('');
                setConfirmPassword('');
            }
        } finally {
            setUpdatingPassword(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (deleteConfirmText !== 'ELIMINA') return;
        setDeletingAccount(true);
        setDeleteError(null);

        try {
            const res = await fetch('/api/account/delete', { method: 'DELETE' });
            const data = await res.json();

            if (!res.ok) {
                setDeleteError(data.error || 'Impossibile eliminare il profilo.');
                return;
            }

            await supabase.auth.signOut();
            router.push('/');
            router.refresh();
        } catch {
            setDeleteError('Errore di rete durante l’eliminazione.');
        } finally {
            setDeletingAccount(false);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push('/');
        router.refresh();
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                <p className="text-xs font-semibold text-[#5C6B63]">Apertura taccuino personale...</p>
            </div>
        );
    }

    const totalXp = profile?.total_xp ?? 0;
    const levelInfo = calculateLevelInfo(totalXp);
    const activeStreak = getEffectiveStreak(profile?.streak_days, profile?.last_activity_date);
    const badges = getUserBadges({
        unlockedCount,
        reportsCount,
        raidsCount,
        streakDays: activeStreak,
    });
    const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] pb-28">
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3.5">
                <div className="max-w-md mx-auto flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E6F46]">
                            Passaporto Spedizione
                        </span>
                        <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                            Profilo Esploratore
                        </h1>
                    </div>
                    <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-xs font-extrabold px-3 py-1.5 rounded-full">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Liv. {levelInfo.level}</span>
                    </div>
                </div>
            </header>

            <main className="max-w-md mx-auto px-4 pt-4 space-y-5">
                {/* 1. Tesserino Identità & Avanzamento XP */}
                <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 shadow-[0_6px_20px_rgba(23,38,30,0.06)] space-y-4">
                    <div className="flex items-center gap-3.5">
                        <div className="relative w-16 h-16 rounded-2xl bg-[#E6F4EC] border-2 border-[#1E6F46] flex items-center justify-center text-2xl font-black text-[#1E6F46] shrink-0">
                            {profile?.nickname?.slice(0, 1).toUpperCase() || 'E'}
                            <span className="absolute -bottom-1.5 -right-1.5 bg-[#D97706] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border-2 border-white">
                                L{levelInfo.level}
                            </span>
                        </div>

                        <div className="min-w-0 flex-1">
                            {isEditingName ? (
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="text"
                                        value={nicknameInput}
                                        onChange={(e) => setNicknameInput(e.target.value)}
                                        maxLength={24}
                                        className="w-full bg-[#FAF8F3] border border-[#1E6F46] rounded-xl px-2.5 py-1 text-sm font-bold text-[#17261E] focus:outline-none"
                                        placeholder="Nome esploratore"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSaveNickname}
                                        disabled={savingName}
                                        className="p-1.5 rounded-xl bg-[#1E6F46] text-white cursor-pointer"
                                        aria-label="Salva nome"
                                    >
                                        <Check className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsEditingName(false);
                                            setNicknameInput(profile?.nickname || '');
                                        }}
                                        className="p-1.5 rounded-xl bg-[#F3EFE6] text-[#5C6B63] cursor-pointer"
                                        aria-label="Annulla"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <h2 className="text-lg font-extrabold text-[#17261E] truncate">
                                        {profile?.nickname || 'Esploratore'}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setIsEditingName(true)}
                                        className="p-1 rounded-lg text-[#5C6B63] hover:text-[#1E6F46] hover:bg-[#F3EFE6] transition cursor-pointer"
                                        title="Modifica nome"
                                    >
                                        <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}

                            <p className="text-xs font-bold text-[#1E6F46] mt-0.5">{levelInfo.rankTitle}</p>
                            {userEmail && (
                                <p className="text-[11px] text-[#5C6B63] truncate mt-0.5">{userEmail}</p>
                            )}
                        </div>
                    </div>

                    {/* Barra Progresso Livello */}
                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-[#17261E]">Progresso Grado</span>
                            <span className="text-[#1E6F46]">
                                {levelInfo.currentXp.toLocaleString('it-IT')} /{' '}
                                {levelInfo.nextLevelXp.toLocaleString('it-IT')} XP
                            </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#E2DDD2] rounded-full overflow-hidden">
                            <div
                                className="h-full bg-linear-to-r from-[#1E6F46] to-[#D97706] rounded-full transition-all duration-500"
                                style={{ width: `${levelInfo.progressPercentage}%` }}
                            />
                        </div>
                        <div className="text-[11px] text-[#5C6B63]">
                            Mancano{' '}
                            <strong className="text-[#17261E]">
                                {levelInfo.xpNeededForNext.toLocaleString('it-IT')} XP
                            </strong>{' '}
                            al Livello {levelInfo.level + 1}
                        </div>
                    </div>

                    {/* Pillole Streak & XP Totali */}
                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#D97706] shrink-0">
                                <Flame className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-sm font-extrabold text-[#17261E]">
                                    {activeStreak} {activeStreak === 1 ? 'Giorno' : 'Giorni'}
                                </div>
                                <div className="text-[10px] font-semibold text-[#5C6B63]">Serie attiva</div>
                            </div>
                        </div>

                        <div className="bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#1E6F46] shrink-0">
                                <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-sm font-extrabold text-[#17261E]">
                                    {totalXp.toLocaleString('it-IT')} XP
                                </div>
                                <div className="text-[10px] font-semibold text-[#5C6B63]">Esperienza zaino</div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. Metriche sul Campo */}
                <section className="grid grid-cols-3 gap-2.5">
                    <Link
                        href="/dex"
                        className="bg-white border border-[#E2DDD2] rounded-2xl p-3 text-center hover:border-[#1E6F46] transition"
                    >
                        <BookOpen className="w-5 h-5 text-[#1E6F46] mx-auto mb-1" />
                        <div className="text-base font-black text-[#17261E]">
                            {unlockedCount}/{totalSpeciesCount}
                        </div>
                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Eco-Dex</div>
                    </Link>

                    <Link
                        href="/"
                        className="bg-white border border-[#E2DDD2] rounded-2xl p-3 text-center hover:border-[#D93848] transition"
                    >
                        <MapPin className="w-5 h-5 text-[#D93848] mx-auto mb-1" />
                        <div className="text-base font-black text-[#17261E]">{reportsCount}</div>
                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Segnalazioni</div>
                    </Link>

                    <Link
                        href="/raids"
                        className="bg-white border border-[#E2DDD2] rounded-2xl p-3 text-center hover:border-[#D97706] transition"
                    >
                        <Flag className="w-5 h-5 text-[#D97706] mx-auto mb-1" />
                        <div className="text-base font-black text-[#17261E]">{raidsCount}</div>
                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Raid Svolti</div>
                    </Link>
                </section>

                {/* 3. Toppe & Distintivi del Parco */}
                <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Award className="w-4 h-4 text-[#D97706]" />
                            <h3 className="font-extrabold text-sm text-[#17261E]">Toppe &amp; Riconoscimenti</h3>
                        </div>
                        <span className="text-xs font-bold text-[#1E6F46] bg-[#E6F4EC] px-2.5 py-0.5 rounded-full">
                            {unlockedBadgesCount}/{badges.length}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        {badges.map((badge) => (
                            <div
                                key={badge.id}
                                className={`rounded-2xl p-2.5 border text-center transition ${badge.unlocked
                                    ? 'bg-[#FAF8F3] border-[#1E6F46]/40 shadow-xs'
                                    : 'bg-[#F3EFE6]/50 border-[#E2DDD2] opacity-55 grayscale'
                                    }`}
                            >
                                <div className="text-2xl mb-1">{badge.icon}</div>
                                <div className="text-[11px] font-extrabold text-[#17261E] leading-tight">
                                    {badge.name}
                                </div>
                                <div className="text-[9px] text-[#5C6B63] mt-0.5 leading-tight">
                                    {badge.requirement}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 4. Ultime Catalogazioni nel Diario */}
                <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#1E6F46]" />
                            <h3 className="font-extrabold text-sm text-[#17261E]">Ultime Specie Catalogate</h3>
                        </div>
                        <Link
                            href="/dex"
                            className="inline-flex items-center gap-0.5 text-xs font-bold text-[#1E6F46] hover:underline"
                        >
                            <span>Apri Eco-Dex</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    {recentDiscoveries.length > 0 ? (
                        <div className="space-y-2">
                            {recentDiscoveries.map((item) => (
                                <div
                                    key={item.species_id}
                                    className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl px-3 py-2.5 flex items-center justify-between"
                                >
                                    <div>
                                        <span className="text-[10px] font-bold text-[#1E6F46] uppercase">
                                            #{String(item.codex_species?.dex_number || 0).padStart(3, '0')} •{' '}
                                            {item.codex_species?.category || 'Reperto'}
                                        </span>
                                        <div className="text-xs font-extrabold text-[#17261E]">
                                            {item.codex_species?.name || item.species_id}
                                        </div>
                                    </div>
                                    <span className="bg-white border border-[#E2DDD2] text-[#17261E] text-[11px] font-extrabold px-2.5 py-1 rounded-xl">
                                        x{item.found_count}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-[#FAF8F3] border border-dashed border-[#E2DDD2] rounded-2xl p-4 text-center space-y-2">
                            <p className="text-xs text-[#5C6B63]">
                                Non hai ancora catalogato nessuna specie nel tuo taccuino.
                            </p>
                            <Link
                                href="/scan"
                                className="inline-flex items-center gap-1.5 bg-[#1E6F46] text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                            >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Avvia prima scansione</span>
                            </Link>
                        </div>
                    )}
                </section>

                {/* 5. Ultime Segnalazioni Georeferenziate */}
                {recentReports.length > 0 && (
                    <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3">
                        <h3 className="font-extrabold text-sm text-[#17261E]">Le tue Segnalazioni Recenti</h3>
                        <div className="space-y-2">
                            {recentReports.map((rep) => (
                                <div
                                    key={rep.id}
                                    className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-2.5 flex items-center gap-3"
                                >
                                    <img
                                        src={rep.photo_url}
                                        alt="Segnalazione"
                                        className="w-12 h-12 rounded-xl object-cover border border-[#E2DDD2] shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-extrabold text-[#17261E] truncate">
                                            {rep.codex_species?.name || rep.species_id}
                                        </div>
                                        <div className="text-[10px] text-[#5C6B63]">
                                            Stato:{' '}
                                            <span className="font-bold text-[#D93848] uppercase">{rep.status}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 6. Sicurezza & Impostazioni Account */}
                <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-4">
                    <h3 className="font-extrabold text-sm text-[#17261E]">Sicurezza &amp; Credenziali</h3>

                    <form onSubmit={handleUpdateEmail} className="space-y-2">
                        <label className="block text-xs font-bold text-[#5C6B63]">
                            Modifica indirizzo Email
                        </label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Mail className="w-4 h-4 text-[#5C6B63] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="email"
                                    value={newEmail}
                                    onChange={(e) => setNewEmail(e.target.value)}
                                    placeholder={userEmail || 'nuova@email.it'}
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#17261E] focus:outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={updatingEmail || !newEmail.trim()}
                                className="bg-[#1E6F46] disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition"
                            >
                                {updatingEmail ? '...' : 'Aggiorna'}
                            </button>
                        </div>
                        {emailFeedback && (
                            <p
                                className={`text-[11px] font-semibold ${emailFeedback.type === 'ok' ? 'text-[#1E6F46]' : 'text-[#D93848]'
                                    }`}
                            >
                                {emailFeedback.text}
                            </p>
                        )}
                    </form>

                    <hr className="border-[#E2DDD2]" />

                    <form onSubmit={handleUpdatePassword} className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-[#5C6B63]">Cambia Password</label>
                            <button
                                type="button"
                                onClick={() => setShowPasswords(!showPasswords)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C6B63] hover:text-[#17261E] cursor-pointer"
                            >
                                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                <span>{showPasswords ? 'Nascondi' : 'Mostra'}</span>
                            </button>
                        </div>

                        <div className="space-y-2">
                            <div className="relative">
                                <Lock className="w-4 h-4 text-[#5C6B63] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type={showPasswords ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Nuova password (min. 6 caratteri)"
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#17261E] focus:outline-none"
                                />
                            </div>

                            <div className="relative">
                                <Lock className="w-4 h-4 text-[#5C6B63] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type={showPasswords ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Conferma nuova password"
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-[#17261E] focus:outline-none"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={updatingPassword || !newPassword}
                            className="w-full bg-[#F3EFE6] hover:bg-[#E2DDD2]/70 disabled:opacity-50 text-[#17261E] border border-[#E2DDD2] text-xs font-bold py-2.5 rounded-xl cursor-pointer transition"
                        >
                            {updatingPassword ? 'Salvataggio...' : 'Salva nuova password'}
                        </button>

                        {passwordFeedback && (
                            <p
                                className={`text-[11px] font-semibold ${passwordFeedback.type === 'ok' ? 'text-[#1E6F46]' : 'text-[#D93848]'
                                    }`}
                            >
                                {passwordFeedback.text}
                            </p>
                        )}
                    </form>
                </section>

                {/* 7. Disconnessione & Eliminazione Account */}
                <section className="space-y-2.5 pt-1">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full bg-white hover:bg-[#F3EFE6] border border-[#E2DDD2] text-[#17261E] font-bold text-xs py-3.5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>Esci dall&apos;account</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setDeleteConfirmText('');
                            setDeleteError(null);
                            setShowDeleteModal(true);
                        }}
                        className="w-full bg-transparent hover:bg-[#FEE2E2]/50 text-[#D93848] font-bold text-xs py-3 rounded-2xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Elimina definitivamente account</span>
                    </button>
                </section>
            </main>

            {/* Modale di Conferma Eliminazione Account */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-1000 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="max-w-sm w-full bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-5 shadow-2xl space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-[#FEE2E2] text-[#D93848] flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h4 className="font-extrabold text-base text-[#17261E]">Eliminare il profilo?</h4>
                                <p className="text-xs text-[#5C6B63] mt-1 leading-relaxed">
                                    Questa azione è irreversibile: perderai tutti gli XP, il grado raggiunto, i
                                    distintivi e le specie registrate nel tuo Eco-Dex.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-[#17261E]">
                                Scrivi <span className="text-[#D93848]">ELIMINA</span> per confermare:
                            </label>
                            <input
                                type="text"
                                value={deleteConfirmText}
                                onChange={(e) => setDeleteConfirmText(e.target.value)}
                                placeholder="ELIMINA"
                                className="w-full bg-white border border-[#E2DDD2] focus:border-[#D93848] rounded-xl px-3 py-2 text-xs font-extrabold uppercase text-[#17261E] focus:outline-none"
                            />
                        </div>

                        {deleteError && (
                            <p className="text-[11px] font-semibold text-[#D93848]">{deleteError}</p>
                        )}

                        <div className="flex gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setShowDeleteModal(false)}
                                disabled={deletingAccount}
                                className="flex-1 bg-white border border-[#E2DDD2] text-[#17261E] font-bold text-xs py-2.5 rounded-xl cursor-pointer"
                            >
                                Annulla
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteAccount}
                                disabled={deleteConfirmText !== 'ELIMINA' || deletingAccount}
                                className="flex-1 bg-[#D93848] disabled:opacity-40 text-white font-bold text-xs py-2.5 rounded-xl cursor-pointer transition"
                            >
                                {deletingAccount ? 'Eliminazione...' : 'Conferma'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <BottomNav unlockedCount={unlockedCount} totalSpecies={totalSpeciesCount} />
        </div>
    );
}