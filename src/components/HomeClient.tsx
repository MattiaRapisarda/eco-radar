'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { Profile, TrashReport, CleanStop, CleanRaid } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import { LandingPage } from '@/components/LandingPage';
import {
    calculateLevelInfo,
    getEffectiveStreak,
    computeUpdatedStreak,
} from '@/lib/gamification';
import { Flame, Sparkles, BookOpen, Compass, LogIn, HelpCircle } from 'lucide-react';
import Link from 'next/link';

const RadarMap = dynamic(() => import('@/components/RadarMap'), {
    ssr: false,
    loading: () => (
        <div className="w-full h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
            <Compass className="w-9 h-9 text-[#1E6F46] animate-spin" />
            <p className="text-xs font-semibold text-[#5C6B63]">
                Caricamento mappa territoriale...
            </p>
        </div>
    ),
});

export default function HomeClient() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
    const [guestMapMode, setGuestMapMode] = useState(false);

    const [profile, setProfile] = useState<Profile | null>(null);
    const [allReportsCount, setAllReportsCount] = useState(0);
    const [allCleanedCount, setAllCleanedCount] = useState(0);
    const [firstDiscoveryReports, setFirstDiscoveryReports] = useState<TrashReport[]>([]);
    const [cleanStops, setCleanStops] = useState<CleanStop[]>([]);
    const [raids, setRaids] = useState<CleanRaid[]>([]);
    const [unlockedCount, setUnlockedCount] = useState(0);
    const [totalSpeciesCount, setTotalSpeciesCount] = useState(101);

    useEffect(() => {
        if (typeof window !== 'undefined' && sessionStorage.getItem('eco_radar_guest_map') === '1') {
            setGuestMapMode(true);
        }

        async function loadData() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                setIsAuthenticated(Boolean(user));

                if (user) {
                    const [profRes, dexCountRes] = await Promise.all([
                        supabase.from('profiles').select('*').eq('id', user.id).single(),
                        supabase
                            .from('user_dex')
                            .select('*', { count: 'exact', head: true })
                            .eq('user_id', user.id),
                    ]);

                    if (profRes.data) setProfile(profRes.data as Profile);
                    setUnlockedCount(dexCountRes.count || 0);
                }

                // Carichiamo tutti i pin della community (sia propri sia di altri utenti):
                // 1. Segnalazioni ordinate dalla più vecchia per isolare la 1ª Scoperta di ogni specie
                // 2. Tutti i Clean Stop (fontane, isole ecologiche, ecc.)
                // 3. I Clean Raid validati dall'amministrazione o già svolti
                // 4. Il totale delle specie catalogate nell'Eco-Dex
                const [repRes, stopRes, raidRes, speciesCountRes] = await Promise.all([
                    supabase
                        .from('trash_reports')
                        .select('*, codex_species(*), profiles:user_id(nickname)')
                        .order('created_at', { ascending: true }),
                    supabase.from('clean_stops').select('*'),
                    supabase
                        .from('clean_raids')
                        .select('*')
                        .in('status', ['approved', 'active', 'completed'])
                        .order('event_date', { ascending: false }),
                    supabase
                        .from('codex_species')
                        .select('*', { count: 'exact', head: true }),
                ]);

                let rawReports: TrashReport[] = [];

                if (repRes.error) {
                    const fallbackRes = await supabase
                        .from('trash_reports')
                        .select('*, codex_species(*)')
                        .order('created_at', { ascending: true });
                    if (fallbackRes.data) rawReports = fallbackRes.data as TrashReport[];
                } else if (repRes.data) {
                    rawReports = repRes.data as TrashReport[];
                }

                setAllReportsCount(rawReports.length);
                setAllCleanedCount(rawReports.filter((r) => r.status === 'cleaned').length);

                // Filtra mantenendo SOLO il primo ritrovamento assoluto per ciascun species_id
                const seenSpecies = new Set<string>();
                const uniqueFirstReports: TrashReport[] = [];
                for (const rep of rawReports) {
                    const key = String(rep.species_id).trim();
                    if (!seenSpecies.has(key)) {
                        seenSpecies.add(key);
                        uniqueFirstReports.push(rep);
                    }
                }
                setFirstDiscoveryReports(uniqueFirstReports);

                if (stopRes.data) setCleanStops(stopRes.data as CleanStop[]);
                if (raidRes.data) setRaids(raidRes.data as CleanRaid[]);
                if (typeof speciesCountRes.count === 'number' && speciesCountRes.count > 0) {
                    setTotalSpeciesCount(speciesCountRes.count);
                }
            } finally {
                setLoading(false);
            }
        }

        loadData();
    }, [supabase]);

    const levelInfo = calculateLevelInfo(profile?.total_xp ?? 0);
    const activeStreak = getEffectiveStreak(
        profile?.streak_days,
        profile?.last_activity_date
    );

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
            </div>
        );
    }

    // Mostra la Landing Page con guida rapida agli utenti non autenticati
    if (isAuthenticated === false && !guestMapMode) {
        return (
            <LandingPage
                onExploreMapGuest={() => {
                    if (typeof window !== 'undefined') {
                        sessionStorage.setItem('eco_radar_guest_map', '1');
                    }
                    setGuestMapMode(true);
                }}
                stats={{
                    reportsCount: allReportsCount,
                    cleanedCount: allCleanedCount,
                    raidsCount: raids.length,
                }}
            />
        );
    }

    return (
        <main className="relative min-h-screen bg-[#FAF8F3] text-[#17261E] overflow-hidden">
            <header className="fixed top-3 left-3 right-3 z-900 pointer-events-none">
                <div className="max-w-md mx-auto bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E2DDD2] rounded-3xl p-3 shadow-[0_8px_24px_rgba(23,38,30,0.14)] pointer-events-auto">
                    {profile ? (
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-12 h-12 rounded-full bg-[#E6F4EC] border-2 border-[#1E6F46] flex items-center justify-center shrink-0 text-lg font-extrabold text-[#1E6F46]">
                                    {profile.nickname?.slice(0, 1).toUpperCase() || 'E'}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-extrabold text-sm text-[#17261E] truncate">
                                            {profile.nickname || 'Esploratore'}
                                        </span>
                                        <span className="text-[10px] font-bold text-[#1E6F46] uppercase tracking-wide shrink-0">
                                            - Liv. {levelInfo.level}
                                        </span>
                                    </div>

                                    <div className="mt-1.5 flex items-center gap-2">
                                        <div className="flex-1 h-2 bg-[#E2DDD2] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-linear-to-r from-[#1E6F46] to-[#D97706] rounded-full transition-all duration-500"
                                                style={{ width: `${levelInfo.progressPercentage}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-[#5C6B63]">
                                        <span>
                                            {levelInfo.currentXp.toLocaleString('it-IT')} /{' '}
                                            {levelInfo.nextLevelXp.toLocaleString('it-IT')} XP
                                        </span>
                                    </div>

                                    <div className="mt-1.5 flex items-center gap-1.5">
                                        <span className="inline-flex items-center gap-1 bg-[#F3EFE6] border border-[#E2DDD2] px-2 py-0.5 rounded-lg text-[10px] font-bold text-[#17261E]">
                                            <Flame className="w-3 h-3 text-[#D97706]" />
                                            {activeStreak} {activeStreak === 1 ? 'Giorno' : 'Giorni'}
                                        </span>
                                        <span className="inline-flex items-center gap-1 bg-[#F3EFE6] border border-[#E2DDD2] px-2 py-0.5 rounded-lg text-[10px] font-bold text-[#17261E]">
                                            <Sparkles className="w-3 h-3 text-[#1E6F46]" />
                                            {(profile.total_xp ?? 0).toLocaleString('it-IT')} XP
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <Link
                                href="/dex"
                                className="relative w-16 h-16 rounded-full bg-[#F3EFE6] border-2 border-[#1E6F46]/40 flex flex-col items-center justify-center shrink-0 hover:border-[#1E6F46] transition shadow-inner"
                            >
                                <span className="text-[7.5px] font-extrabold uppercase tracking-wider text-[#1E6F46]">
                                    ECO-DEX
                                </span>
                                <div className="flex items-center gap-0.5 my-0.5">
                                    <BookOpen className="w-3.5 h-3.5 text-[#1E6F46]" />
                                    <span className="text-[11px] font-black text-[#17261E]">
                                        {unlockedCount}/{totalSpeciesCount}
                                    </span>
                                </div>
                                <span className="text-[7px] font-bold uppercase text-[#5C6B63]">
                                    Specie
                                </span>
                            </Link>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <h1 className="font-extrabold text-sm text-[#17261E] truncate">
                                    Eco-Radar • Esplorazione
                                </h1>
                                <p className="text-[11px] text-[#5C6B63] truncate">
                                    Accedi per catalogare specie e guadagnare XP
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (typeof window !== 'undefined') {
                                            sessionStorage.removeItem('eco_radar_guest_map');
                                        }
                                        setGuestMapMode(false);
                                    }}
                                    className="inline-flex items-center gap-1 bg-[#F3EFE6] hover:bg-[#E2DDD2] text-[#17261E] text-xs font-bold px-2.5 py-2 rounded-xl cursor-pointer transition"
                                    title="Apri guida rapida"
                                >
                                    <HelpCircle className="w-3.5 h-3.5 text-[#1E6F46]" />
                                    <span>Guida</span>
                                </button>
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-1.5 bg-[#1E6F46] text-white text-xs font-bold px-3 py-2 rounded-xl"
                                >
                                    <LogIn className="w-3.5 h-3.5" />
                                    <span>Accedi</span>
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </header>

            <RadarMap
                currentUserId={profile?.id ?? null}
                reports={firstDiscoveryReports}
                cleanStops={cleanStops}
                raids={raids}
                onReportCleaned={(cleanedId, cleanedPhotoUrl) => {
                    setFirstDiscoveryReports((prev) =>
                        prev.map((r) =>
                            r.id === cleanedId
                                ? {
                                    ...r,
                                    status: 'cleaned',
                                    cleaned_at: new Date().toISOString(),
                                    cleaned_photo_url: cleanedPhotoUrl ?? r.cleaned_photo_url,
                                }
                                : r
                        )
                    );
                    setAllCleanedCount((c) => c + 1);
                    setProfile((prev) => {
                        if (!prev) return prev;
                        const streakUpdate = computeUpdatedStreak(
                            prev.streak_days,
                            prev.last_activity_date
                        );
                        return {
                            ...prev,
                            total_xp: (prev.total_xp ?? 0) + 100,
                            streak_days: streakUpdate.streak_days,
                            last_activity_date: streakUpdate.last_activity_date,
                        };
                    });
                }}
            />

            <BottomNav unlockedCount={unlockedCount} totalSpecies={totalSpeciesCount} />
        </main>
    );
}