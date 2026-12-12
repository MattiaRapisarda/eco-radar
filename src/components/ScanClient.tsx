'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { CodexSpecies, Profile } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import {
    calculateEarnedXp,
    calculateLevelInfo,
    computeUpdatedStreak,
} from '@/lib/gamification';
import {
    Camera,
    Compass,
    MapPin,
    RefreshCw,
    Sparkles,
    CheckCircle2,
    AlertTriangle,
    Search,
    Send,
    BookOpen,
    Flame,
    Award,
    ArrowRight,
    LogIn,
} from 'lucide-react';

const RARITY_DEFAULT_XP: Record<string, number> = {
    Comune: 30,
    'Non Comune': 60,
    Raro: 100,
    Epico: 175,
    Leggendario: 300,
};

function getSpeciesBaseXp(species: CodexSpecies): number {
    if (typeof species.xp_report === 'number' && species.xp_report > 0) {
        return species.xp_report;
    }
    if (typeof species.base_xp === 'number' && species.base_xp > 0) {
        return species.base_xp;
    }
    return RARITY_DEFAULT_XP[species.rarity] ?? 50;
}

// Comprime lo scatto lato client prima dell'analisi AI e dell'upload
async function compressImageFile(file: File): Promise<{
    blob: Blob;
    dataUrl: string;
}> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            const maxDim = 1200;
            let { width, height } = img;

            if (width > maxDim || height > maxDim) {
                if (width > height) {
                    height = Math.round((height * maxDim) / width);
                    width = maxDim;
                } else {
                    width = Math.round((width * maxDim) / height);
                    height = maxDim;
                }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('Canvas non supportato'));
                return;
            }

            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        reject(new Error('Errore compressione immagine'));
                        return;
                    }
                    resolve({ blob, dataUrl });
                },
                'image/jpeg',
                0.82
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Impossibile leggere lo scatto'));
        };

        img.src = objectUrl;
    });
}

export default function ScanClient() {
    const supabase = createClient();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [speciesList, setSpeciesList] = useState<CodexSpecies[]>([]);
    const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());

    // Stato GPS
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [gpsLoading, setGpsLoading] = useState(true);

    // Stato Scatto & AI
    const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [identifying, setIdentifying] = useState(false);
    const [aiNotes, setAiNotes] = useState<string | null>(null);
    const [aiConfidence, setAiConfidence] = useState<number>(0);

    // Selezione specie
    const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('');
    const [speciesSearch, setSpeciesSearch] = useState('');

    // Invio & Risultato
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [resultSummary, setResultSummary] = useState<{
        species: CodexSpecies;
        earnedXp: number;
        earnedPoints: number;
        isFirstDiscovery: boolean;
        newStreak: number;
        newLevel: number;
    } | null>(null);

    const refreshGps = () => {
        setGpsLoading(true);
        setGpsError(null);

        if (!navigator.geolocation) {
            setGpsError('Geolocalizzazione non supportata dal dispositivo.');
            setGpsLoading(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setCoords({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                });
                setGpsLoading(false);
            },
            () => {
                setGpsError('Attiva il GPS per certificare le coordinate del ritrovamento.');
                setGpsLoading(false);
            },
            { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
    };

    useEffect(() => {
        refreshGps();

        async function initScan() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                if (user) {
                    setUserId(user.id);

                    const [profRes, dexRes] = await Promise.all([
                        supabase.from('profiles').select('*').eq('id', user.id).single(),
                        supabase.from('user_codex').select('species_id').eq('user_id', user.id),
                    ]);

                    if (profRes.data) setProfile(profRes.data as Profile);
                    if (dexRes.data) {
                        const rows = dexRes.data as { species_id: string }[];
                        setUnlockedIds(new Set(rows.map((r) => String(r.species_id))));
                    }
                }

                const { data: spData } = await supabase
                    .from('codex_species')
                    .select('*')
                    .order('dex_number', { ascending: true });

                if (spData && spData.length > 0) {
                    const typedSpecies = spData as CodexSpecies[];
                    setSpeciesList(typedSpecies);
                    setSelectedSpeciesId(String(typedSpecies[0].species_id));
                }
            } finally {
                setLoading(false);
            }
        }

        initScan();
    }, [supabase]);

    const handleCapturePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSubmitError(null);
        setAiNotes(null);
        setIdentifying(true);

        try {
            const { blob, dataUrl } = await compressImageFile(file);
            setPhotoBlob(blob);
            setPhotoPreview(dataUrl);

            const res = await fetch('/api/scan/identify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageBase64: dataUrl }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data.species_id) {
                    setSelectedSpeciesId(String(data.species_id));
                }
                setAiNotes(data.notes || null);
                setAiConfidence(typeof data.confidence === 'number' ? data.confidence : 0);
            }
        } catch {
            setSubmitError('Errore durante l’elaborazione dello scatto. Riprova.');
        } finally {
            setIdentifying(false);
        }
    };

    const selectedSpecies = useMemo(
        () => speciesList.find((s) => String(s.species_id) === selectedSpeciesId) || null,
        [speciesList, selectedSpeciesId]
    );

    const filteredSpeciesOptions = useMemo(() => {
        const q = speciesSearch.trim().toLowerCase();
        if (!q) return speciesList;
        return speciesList.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.category.toLowerCase().includes(q) ||
                String(s.dex_number).padStart(3, '0').includes(q)
        );
    }, [speciesList, speciesSearch]);

    const handleSubmitReport = async () => {
        if (!userId || !profile || !photoBlob || !coords || !selectedSpecies) {
            setSubmitError('Assicurati di aver scattato una foto e attivato il GPS.');
            return;
        }

        setSubmitting(true);
        setSubmitError(null);

        try {
            // 1. Upload foto nel bucket 'reports'
            const filePath = `${userId}/${Date.now()}-${selectedSpecies.species_id}.jpg`;
            const { error: uploadError } = await supabase.storage
                .from('reports')
                .upload(filePath, photoBlob, {
                    contentType: 'image/jpeg',
                    upsert: false,
                });

            if (uploadError) {
                throw new Error(`Upload foto non riuscito: ${uploadError.message}`);
            }

            const { data: publicUrlData } = supabase.storage
                .from('reports')
                .getPublicUrl(filePath);

            const photoUrl = publicUrlData.publicUrl;

            // 2. Inserimento segnalazione attiva in trash_reports
            const { error: reportError } = await supabase.from('trash_reports').insert({
                user_id: userId,
                species_id: selectedSpecies.species_id,
                lat: coords.lat,
                lng: coords.lng,
                photo_url: photoUrl,
                status: 'active',
            });

            if (reportError) {
                throw new Error(`Salvataggio segnalazione fallito: ${reportError.message}`);
            }

            // 3. Verifica se è la prima scoperta nell'Eco-Dex dell'utente
            const { data: existingEntry } = await supabase
                .from('user_codex')
                .select('id, times_found')
                .eq('user_id', userId)
                .eq('species_id', selectedSpecies.species_id)
                .maybeSingle();

            const isFirstDiscovery = !existingEntry;

            if (isFirstDiscovery) {
                await supabase.from('user_codex').insert({
                    user_id: userId,
                    species_id: selectedSpecies.species_id,
                    times_found: 1,
                });
            } else {
                await supabase
                    .from('user_codex')
                    .update({ times_found: (existingEntry.times_found ?? 1) + 1 })
                    .eq('id', existingEntry.id);
            }

            // 4. Calcolo XP, Eco-Punti e Streak
            const baseXp = getSpeciesBaseXp(selectedSpecies);
            const earnedXp = calculateEarnedXp(baseXp, isFirstDiscovery);
            const earnedPoints = isFirstDiscovery ? 25 : 10;

            const updatedXp = (profile.xp ?? 0) + earnedXp;
            const updatedPoints = (profile.eco_points ?? 0) + earnedPoints;
            const streakData = computeUpdatedStreak(
                profile.streak_days,
                profile.last_activity_date
            );

            await supabase
                .from('profiles')
                .update({
                    xp: updatedXp,
                    eco_points: updatedPoints,
                    streak_days: streakData.streak_days,
                    last_activity_date: streakData.last_activity_date,
                })
                .eq('id', userId);

            const newLevelInfo = calculateLevelInfo(updatedXp);

            setUnlockedIds((prev) => new Set(prev).add(String(selectedSpecies.species_id)));
            setProfile({
                ...profile,
                xp: updatedXp,
                eco_points: updatedPoints,
                streak_days: streakData.streak_days,
                last_activity_date: streakData.last_activity_date,
            });

            setResultSummary({
                species: selectedSpecies,
                earnedXp,
                earnedPoints,
                isFirstDiscovery,
                newStreak: streakData.streak_days,
                newLevel: newLevelInfo.level,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Errore imprevisto durante il salvataggio.';
            setSubmitError(message);
        } finally {
            setSubmitting(false);
        }
    };

    const resetScanner = () => {
        setPhotoBlob(null);
        setPhotoPreview(null);
        setAiNotes(null);
        setAiConfidence(0);
        setSubmitError(null);
        setResultSummary(null);
        refreshGps();
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                <p className="text-xs font-semibold text-[#5C6B63]">Inizializzazione Scanner AI...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] pb-28">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3.5">
                <div className="max-w-md mx-auto flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E6F46]">
                            Rilevamento sul Campo
                        </span>
                        <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                            Scanner Ecologico AI
                        </h1>
                    </div>

                    <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-xs font-extrabold px-3 py-1.5 rounded-full">
                        <BookOpen className="w-4 h-4" />
                        <span>
                            {unlockedIds.size}/{speciesList.length || 100}
                        </span>
                    </div>
                </div>
            </header>

            <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
                {!userId ? (
                    <div className="bg-white border border-[#E2DDD2] rounded-3xl p-6 text-center space-y-3 shadow-2xs">
                        <div className="w-12 h-12 rounded-full bg-[#E6F4EC] text-[#1E6F46] flex items-center justify-center mx-auto">
                            <Camera className="w-6 h-6" />
                        </div>
                        <h2 className="text-base font-extrabold text-[#17261E]">
                            Accedi per catalogare i reperti
                        </h2>
                        <p className="text-xs text-[#5C6B63] leading-relaxed">
                            Per garantire l&apos;affidabilità dei dati territoriali, le segnalazioni e gli
                            sblocchi Eco-Dex sono riservati agli esploratori registrati.
                        </p>
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-2 bg-[#1E6F46] text-white text-xs font-bold px-5 py-3 rounded-2xl"
                        >
                            <LogIn className="w-4 h-4" />
                            <span>Accedi o Registrati</span>
                        </Link>
                    </div>
                ) : resultSummary ? (
                    /* Schermata di Celebrazione & Riepilogo Ricompense */
                    <section className="bg-white border border-[#1E6F46]/35 rounded-3xl p-5 shadow-[0_8px_24px_rgba(23,38,30,0.08)] space-y-4 text-center">
                        <div className="w-14 h-14 rounded-full bg-[#E6F4EC] text-[#1E6F46] flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-8 h-8" />
                        </div>

                        <div className="space-y-1">
                            {resultSummary.isFirstDiscovery ? (
                                <span className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full">
                                    <Sparkles className="w-3 h-3" />
                                    Nuova Specie Sbloccata nell&apos;Eco-Dex!
                                </span>
                            ) : (
                                <span className="inline-block bg-[#E6F4EC] text-[#1E6F46] text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                                    Segnalazione Registrata sulla Mappa
                                </span>
                            )}

                            <h2 className="text-lg font-extrabold text-[#17261E] pt-1">
                                #{String(resultSummary.species.dex_number).padStart(3, '0')} •{' '}
                                {resultSummary.species.name}
                            </h2>
                            <p className="text-xs text-[#5C6B63]">{resultSummary.species.category}</p>
                        </div>

                        {/* Metriche Ricompensa */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Esperienza</div>
                                <div className="text-sm font-black text-[#D97706] mt-0.5">
                                    +{resultSummary.earnedXp} XP
                                </div>
                            </div>

                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Eco-Punti</div>
                                <div className="text-sm font-black text-[#1E6F46] mt-0.5">
                                    +{resultSummary.earnedPoints}
                                </div>
                            </div>

                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Serie</div>
                                <div className="text-sm font-black text-[#17261E] mt-0.5 inline-flex items-center gap-1">
                                    <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                                    {resultSummary.newStreak}g
                                </div>
                            </div>
                        </div>

                        <div className="bg-[#F3EFE6] rounded-2xl p-3 flex items-center justify-center gap-2 text-xs font-bold text-[#17261E]">
                            <Award className="w-4 h-4 text-[#1E6F46]" />
                            <span>Livello attuale: {resultSummary.newLevel}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={resetScanner}
                                className="bg-[#F3EFE6] hover:bg-[#E2DDD2] text-[#17261E] font-bold text-xs py-3 rounded-2xl transition cursor-pointer"
                            >
                                Nuova Scansione
                            </button>

                            <Link
                                href="/dex"
                                className="bg-[#1E6F46] hover:bg-[#175736] text-white font-bold text-xs py-3 rounded-2xl flex items-center justify-center gap-1.5 transition"
                            >
                                <span>Apri Eco-Dex</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </section>
                ) : (
                    <>
                        {/* 1. Stato GPS */}
                        <section className="bg-white border border-[#E2DDD2] rounded-2xl p-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${coords
                                            ? 'bg-[#E6F4EC] text-[#1E6F46]'
                                            : 'bg-[#FEE2E2] text-[#D93848]'
                                        }`}
                                >
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-[#17261E]">
                                        {gpsLoading
                                            ? 'Acquisizione coordinate GPS...'
                                            : coords
                                                ? 'Posizione GPS certificata'
                                                : 'Posizione non disponibile'}
                                    </div>
                                    <div className="text-[10.5px] text-[#5C6B63] truncate">
                                        {coords
                                            ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
                                            : gpsError || 'Necessaria per geolocalizzare il reperto'}
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={refreshGps}
                                className="p-2 rounded-xl bg-[#F3EFE6] text-[#17261E] hover:bg-[#E2DDD2] transition cursor-pointer shrink-0"
                                title="Aggiorna GPS"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                            </button>
                        </section>

                        {/* 2. Area Fotocamera dal vivo */}
                        <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3 shadow-2xs">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handleCapturePhoto}
                                className="hidden"
                            />

                            {photoPreview ? (
                                <div className="space-y-3">
                                    <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD2] bg-[#F3EFE6] aspect-4/3">
                                        <img
                                            src={photoPreview}
                                            alt="Anteprima scatto"
                                            className="w-full h-full object-cover"
                                        />
                                        {identifying && (
                                            <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white">
                                                <Sparkles className="w-7 h-7 animate-pulse text-[#F59E0B]" />
                                                <span className="text-xs font-bold">
                                                    Analisi AI del reperto in corso...
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-semibold text-[#5C6B63]">
                                            Scatto pronto per la catalogazione
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="text-xs font-extrabold text-[#1E6F46] hover:underline cursor-pointer"
                                        >
                                            Scatta di nuovo
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full border-2 border-dashed border-[#1E6F46]/40 hover:border-[#1E6F46] bg-[#FAF8F3] rounded-2xl py-10 px-4 flex flex-col items-center justify-center gap-2.5 text-center transition cursor-pointer"
                                >
                                    <div className="w-14 h-14 rounded-full bg-[#E6F4EC] text-[#1E6F46] flex items-center justify-center">
                                        <Camera className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-extrabold text-[#17261E]">
                                            Apri Fotocamera sul Campo
                                        </p>
                                        <p className="text-[11px] text-[#5C6B63] mt-0.5 max-w-xs">
                                            Inquadra il rifiuto abbandonato: l&apos;AI lo classificherà
                                            automaticamente nel catalogo Eco-Dex.
                                        </p>
                                    </div>
                                </button>
                            )}

                            {/* Esito analisi AI */}
                            {aiNotes && (
                                <div className="bg-[#E6F4EC] border border-[#1E6F46]/25 rounded-2xl p-3 flex items-start gap-2.5">
                                    <Sparkles className="w-4 h-4 text-[#1E6F46] shrink-0 mt-0.5" />
                                    <div className="text-xs text-[#17261E]">
                                        <div className="font-extrabold text-[#1E6F46]">
                                            Suggerimento AI{' '}
                                            {aiConfidence > 0
                                                ? `(${Math.round(aiConfidence * 100)}% affidabilità)`
                                                : ''}
                                        </div>
                                        <p className="text-[11px] text-[#5C6B63] mt-0.5">{aiNotes}</p>
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* 3. Conferma o Modifica Specie Catalogata */}
                        <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3 shadow-2xs">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-extrabold text-[#17261E]">
                                    Classificazione Reperto (Eco-Dex)
                                </label>
                                {selectedSpecies && (
                                    <span className="text-[11px] font-extrabold text-[#D97706]">
                                        +{getSpeciesBaseXp(selectedSpecies)} XP
                                        {!unlockedIds.has(String(selectedSpecies.species_id))
                                            ? ' (+100 Bonus Nuova!)'
                                            : ''}
                                    </span>
                                )}
                            </div>

                            {/* Filtro rapido lista specie */}
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-[#5C6B63] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={speciesSearch}
                                    onChange={(e) => setSpeciesSearch(e.target.value)}
                                    placeholder="Filtra specie per nome, categoria o #numero..."
                                    className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl pl-8 pr-3 py-2 text-xs focus:outline-none"
                                />
                            </div>

                            <select
                                value={selectedSpeciesId}
                                onChange={(e) => setSelectedSpeciesId(e.target.value)}
                                className="w-full bg-[#FAF8F3] border border-[#E2DDD2] focus:border-[#1E6F46] rounded-xl px-3 py-2.5 text-xs font-bold text-[#17261E] focus:outline-none"
                            >
                                {filteredSpeciesOptions.map((sp) => {
                                    const isNew = !unlockedIds.has(String(sp.species_id));
                                    return (
                                        <option key={sp.species_id} value={sp.species_id}>
                                            #{String(sp.dex_number).padStart(3, '0')} • {sp.name} ({sp.category})
                                            {isNew ? ' ★ NUOVA' : ''}
                                        </option>
                                    );
                                })}
                            </select>

                            {submitError && (
                                <div className="bg-[#FEE2E2] border border-[#D93848]/30 text-[#D93848] rounded-xl p-2.5 text-[11px] font-semibold flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 shrink-0" />
                                    <span>{submitError}</span>
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={submitting || identifying || !photoBlob || !coords || !selectedSpecies}
                                onClick={handleSubmitReport}
                                className="w-full bg-[#1E6F46] hover:bg-[#175736] disabled:bg-[#E2DDD2] disabled:text-[#5C6B63] text-white font-extrabold text-xs py-3.5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                            >
                                <Send className="w-4 h-4" />
                                <span>
                                    {submitting
                                        ? 'Registrazione nel taccuino...'
                                        : 'Conferma Ritrovamento e Sblocca'}
                                </span>
                            </button>
                        </section>
                    </>
                )}
            </main>

            <BottomNav unlockedCount={unlockedIds.size} totalSpecies={speciesList.length || 100} />
        </div>
    );
}