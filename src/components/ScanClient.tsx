'use client';

import { useEffect, useRef, useState } from 'react';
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

type PipelineStep = 'idle' | 'analyzing' | 'saving';

export default function ScanClient() {
    const supabase = createClient();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [speciesMap, setSpeciesMap] = useState<Record<string, CodexSpecies>>({});
    const [totalSpeciesCount, setTotalSpeciesCount] = useState<number>(101);
    const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());

    // Stato GPS
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [gpsLoading, setGpsLoading] = useState(true);

    // Stato Pipeline Automatica
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [pipelineStep, setPipelineStep] = useState<PipelineStep>('idle');
    const [scanError, setScanError] = useState<string | null>(null);

    // Risultato finale
    const [resultSummary, setResultSummary] = useState<{
        species: CodexSpecies;
        detectedLabel: string;
        aiNotes: string;
        confidence: number;
        earnedXp: number;
        foundCount: number;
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
                        supabase.from('user_dex').select('species_id').eq('user_id', user.id),
                    ]);

                    if (profRes.data) setProfile(profRes.data as Profile);
                    if (dexRes.data) {
                        const rows = dexRes.data as { species_id: string }[];
                        setUnlockedIds(new Set(rows.map((r) => String(r.species_id).trim())));
                    }
                }

                const { data: spData } = await supabase
                    .from('codex_species')
                    .select('*')
                    .order('dex_number', { ascending: true });

                if (spData && spData.length > 0) {
                    const typedSpecies = spData as CodexSpecies[];
                    const map: Record<string, CodexSpecies> = {};
                    for (const sp of typedSpecies) {
                        map[String(sp.species_id).trim()] = sp;
                    }
                    setSpeciesMap(map);
                    setTotalSpeciesCount(typedSpecies.length);
                }
            } finally {
                setLoading(false);
            }
        }

        initScan();
    }, [supabase]);

    // Pipeline unica: Scatto -> Riconoscimento AI -> Salvataggio automatico
    const handleAutomaticScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        if (!userId || !profile) {
            setScanError('Devi effettuare l’accesso prima di scansionare.');
            return;
        }

        if (!coords) {
            setScanError('Coordinate GPS non ancora rilevate. Attiva il GPS e riprova.');
            refreshGps();
            return;
        }

        setScanError(null);
        setPipelineStep('analyzing');

        try {
            // 1. Compressione immagine
            const { blob, dataUrl } = await compressImageFile(file);
            setPhotoPreview(dataUrl);

            // 2. Identificazione automatica tramite Vision AI
            const aiRes = await fetch('/api/scan/identify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageBase64: dataUrl }),
            });

            const aiData = await aiRes.json();

            if (!aiRes.ok || !aiData.species_id) {
                throw new Error(
                    aiData.error || 'Impossibile identificare il rifiuto nello scatto.'
                );
            }

            const rawSpeciesId = String(aiData.species_id).trim();
            let identifiedSpecies: CodexSpecies | undefined = speciesMap[rawSpeciesId];

            // Fallback dinamico dal DB (es. per UNLISTED_WASTE aggiunta dopo l'apertura della pagina)
            if (!identifiedSpecies) {
                const { data: freshSpecies } = await supabase
                    .from('codex_species')
                    .select('*')
                    .eq('species_id', rawSpeciesId)
                    .maybeSingle();

                if (freshSpecies) {
                    identifiedSpecies = freshSpecies as CodexSpecies;
                    setSpeciesMap((prev) => ({
                        ...prev,
                        [String(identifiedSpecies!.species_id).trim()]: identifiedSpecies!,
                    }));
                    setTotalSpeciesCount((prev) => Math.max(prev, Object.keys(speciesMap).length + 1));
                }
            }

            if (!identifiedSpecies) {
                throw new Error('Specie restituita non trovata nel catalogo locale.');
            }

            // 3. Upload foto su Storage 'reports' e inserimento in 'trash_reports'
            setPipelineStep('saving');

            const filePath = `${userId}/${Date.now()}-${identifiedSpecies.species_id}.jpg`;
            const { error: uploadError } = await supabase.storage
                .from('reports')
                .upload(filePath, blob, {
                    contentType: 'image/jpeg',
                    upsert: false,
                });

            if (uploadError) {
                throw new Error(`Upload foto fallito: ${uploadError.message}`);
            }

            const { data: publicUrlData } = supabase.storage
                .from('reports')
                .getPublicUrl(filePath);

            const photoUrl = publicUrlData.publicUrl;

            const { error: reportError } = await supabase.from('trash_reports').insert({
                user_id: userId,
                species_id: identifiedSpecies.species_id,
                lat: coords.lat,
                lng: coords.lng,
                photo_url: photoUrl,
                status: 'open',
            });

            if (reportError) {
                throw new Error(`Registrazione segnalazione fallita: ${reportError.message}`);
            }

            // 4. Aggiornamento tabella user_dex (found_count, last_photo_url, last_found_at)
            const { data: existingEntry, error: fetchDexError } = await supabase
                .from('user_dex')
                .select('found_count')
                .eq('user_id', userId)
                .eq('species_id', identifiedSpecies.species_id)
                .maybeSingle();

            if (fetchDexError) {
                throw new Error(`Lettura Eco-Dex fallita: ${fetchDexError.message}`);
            }

            const isFirstDiscovery = !existingEntry;
            const newFoundCount = isFirstDiscovery ? 1 : (existingEntry.found_count ?? 1) + 1;

            if (isFirstDiscovery) {
                const { error: insertDexError } = await supabase.from('user_dex').insert({
                    user_id: userId,
                    species_id: identifiedSpecies.species_id,
                    found_count: 1,
                    last_photo_url: photoUrl,
                });

                if (insertDexError) {
                    throw new Error(`Sblocco Eco-Dex fallito: ${insertDexError.message}`);
                }
            } else {
                const { error: updateDexError } = await supabase
                    .from('user_dex')
                    .update({
                        found_count: newFoundCount,
                        last_photo_url: photoUrl,
                        last_found_at: new Date().toISOString(),
                    })
                    .eq('user_id', userId)
                    .eq('species_id', identifiedSpecies.species_id);

                if (updateDexError) {
                    throw new Error(`Aggiornamento Eco-Dex fallito: ${updateDexError.message}`);
                }
            }

            // 5. Calcolo e salvataggio total_xp e streak su profiles
            const baseXp = getSpeciesBaseXp(identifiedSpecies);
            const earnedXp = calculateEarnedXp(baseXp, isFirstDiscovery);

            const updatedTotalXp = (profile.total_xp ?? 0) + earnedXp;
            const streakData = computeUpdatedStreak(
                profile.streak_days,
                profile.last_activity_date
            );

            const { error: profileUpdateError } = await supabase
                .from('profiles')
                .update({
                    total_xp: updatedTotalXp,
                    streak_days: streakData.streak_days,
                    last_activity_date: streakData.last_activity_date,
                })
                .eq('id', userId);

            if (profileUpdateError) {
                throw new Error(`Aggiornamento XP profilo fallito: ${profileUpdateError.message}`);
            }

            const newLevelInfo = calculateLevelInfo(updatedTotalXp);

            setUnlockedIds((prev) =>
                new Set(prev).add(String(identifiedSpecies!.species_id).trim())
            );
            setProfile({
                ...profile,
                total_xp: updatedTotalXp,
                streak_days: streakData.streak_days,
                last_activity_date: streakData.last_activity_date,
            });

            const detectedLabel =
                identifiedSpecies.species_id === 'UNLISTED_WASTE' && aiData.detected_label
                    ? `${identifiedSpecies.name} (${aiData.detected_label})`
                    : identifiedSpecies.name;

            setResultSummary({
                species: identifiedSpecies,
                detectedLabel,
                aiNotes: aiData.notes || 'Rifiuto classificato automaticamente.',
                confidence: typeof aiData.confidence === 'number' ? aiData.confidence : 0.85,
                earnedXp,
                foundCount: newFoundCount,
                isFirstDiscovery,
                newStreak: streakData.streak_days,
                newLevel: newLevelInfo.level,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Errore durante la scansione automatica.';
            setScanError(message);
        } finally {
            setPipelineStep('idle');
        }
    };

    const resetScanner = () => {
        setPhotoPreview(null);
        setScanError(null);
        setResultSummary(null);
        setPipelineStep('idle');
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
                            Rilevamento Automatico
                        </span>
                        <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                            Scanner Ecologico AI
                        </h1>
                    </div>

                    <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-xs font-extrabold px-3 py-1.5 rounded-full">
                        <BookOpen className="w-4 h-4" />
                        <span>
                            {unlockedIds.size}/{totalSpeciesCount}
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
                            Scatta una foto sul territorio: l&apos;intelligenza artificiale identificherà
                            automaticamente il rifiuto e aggiornerà il tuo Eco-Dex.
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
                    /* Schermata Finale di Celebrazione */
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
                                    Reperto Catalogato Automaticamente
                                </span>
                            )}

                            <h2 className="text-lg font-extrabold text-[#17261E] pt-1">
                                #{String(resultSummary.species.dex_number).padStart(3, '0')} •{' '}
                                {resultSummary.detectedLabel}
                            </h2>
                            <p className="text-xs font-semibold text-[#5C6B63]">
                                {resultSummary.species.category} • {resultSummary.species.rarity}
                            </p>
                        </div>

                        {photoPreview && (
                            <div className="rounded-2xl overflow-hidden border border-[#E2DDD2] aspect-16/9 max-h-44 mx-auto">
                                <img
                                    src={photoPreview}
                                    alt={resultSummary.detectedLabel}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}

                        <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3 text-left flex items-start gap-2">
                            <Sparkles className="w-4 h-4 text-[#1E6F46] shrink-0 mt-0.5" />
                            <div className="text-[11px] text-[#5C6B63]">
                                <span className="font-extrabold text-[#17261E]">
                                    Analisi AI ({Math.round(resultSummary.confidence * 100)}%):{' '}
                                </span>
                                {resultSummary.aiNotes}
                            </div>
                        </div>

                        {/* Metriche Ricompensa */}
                        <div className="grid grid-cols-3 gap-2">
                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Esperienza</div>
                                <div className="text-sm font-black text-[#D97706] mt-0.5">
                                    +{resultSummary.earnedXp} XP
                                </div>
                            </div>

                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Trovati</div>
                                <div className="text-sm font-black text-[#1E6F46] mt-0.5">
                                    x{resultSummary.foundCount}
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

                        {/* 2. Fotocamera Automatica One-Tap */}
                        <section className="bg-white border border-[#E2DDD2] rounded-3xl p-4 space-y-3 shadow-2xs">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handleAutomaticScan}
                                disabled={pipelineStep !== 'idle'}
                                className="hidden"
                            />

                            {pipelineStep !== 'idle' && photoPreview ? (
                                <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD2] bg-[#F3EFE6] aspect-4/3">
                                    <img
                                        src={photoPreview}
                                        alt="Scatto in elaborazione"
                                        className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 text-white px-4 text-center">
                                        <Sparkles className="w-8 h-8 animate-pulse text-[#F59E0B]" />
                                        <span className="text-sm font-extrabold">
                                            {pipelineStep === 'analyzing'
                                                ? 'Riconoscimento AI in corso...'
                                                : 'Salvataggio e sblocco Eco-Dex...'}
                                        </span>
                                        <span className="text-[11px] text-white/80">
                                            Identificazione automatica del reperto nel catalogo
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    disabled={!coords || gpsLoading}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full border-2 border-dashed border-[#1E6F46]/45 hover:border-[#1E6F46] disabled:border-[#E2DDD2] bg-[#FAF8F3] disabled:opacity-60 rounded-2xl py-12 px-4 flex flex-col items-center justify-center gap-3 text-center transition cursor-pointer disabled:cursor-not-allowed"
                                >
                                    <div className="w-16 h-16 rounded-full bg-[#1E6F46] text-white flex items-center justify-center shadow-md">
                                        <Camera className="w-8 h-8" />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-base font-extrabold text-[#17261E]">
                                            Scatta e Cataloga Automaticamente
                                        </p>
                                        <p className="text-xs text-[#5C6B63] max-w-xs mx-auto leading-relaxed">
                                            Inquadra il rifiuto abbandonato: l&apos;AI lo riconoscerà, lo
                                            pubblicherà sulla mappa e sbloccherà la scheda nel tuo Eco-Dex.
                                        </p>
                                    </div>
                                </button>
                            )}

                            {scanError && (
                                <div className="bg-[#FEE2E2] border border-[#D93848]/30 text-[#D93848] rounded-2xl p-3 text-xs font-semibold flex items-start gap-2.5">
                                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <p>{scanError}</p>
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="text-[11px] font-extrabold underline cursor-pointer"
                                        >
                                            Riprova con un nuovo scatto
                                        </button>
                                    </div>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>

            <BottomNav unlockedCount={unlockedIds.size} totalSpecies={totalSpeciesCount} />
        </div>
    );
}