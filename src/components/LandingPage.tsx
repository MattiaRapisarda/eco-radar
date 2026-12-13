'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight,
    Award,
    Camera,
    CheckCircle2,
    Compass,
    Flag,
    Flame,
    Gift,
    MapPin,
    Radar,
    ShieldCheck,
    Sparkles,
    Store,
    Trophy,
} from 'lucide-react';

interface LandingPageProps {
    onExploreMapGuest: () => void;
    stats?: {
        reportsCount: number;
        cleanedCount: number;
        raidsCount: number;
    };
}

type FieldMode = 'discovery' | 'cleanup' | 'raid';

const FIELD_MODES: Record<
    FieldMode,
    {
        label: string;
        shortTag: string;
        headline: string;
        subline: string;
        rewardBadge: string;
        pinAccent: string;
        ringColor: string;
    }
> = {
    discovery: {
        label: '1ª Scoperta',
        shortTag: 'Scanner AI • 101 Specie',
        headline: 'Fissa il rifiuto sulla mappa',
        subline:
            'Inquadri la Specie nell’Eco-Dex, registri la posizione e attivi il punto per la community.',
        rewardBadge: '+50 XP • Serie attiva',
        pinAccent: 'bg-[#D93848]',
        ringColor: 'border-[#D93848]/40',
    },
    cleanup: {
        label: 'Bonifica 25m',
        shortTag: 'Verifica pulizia sul posto',
        headline: 'Ripulisci e certifica dal vivo',
        subline:
            'Entro 25 metri dal punto scatti la foto dell’area ripulita e sblocchi subito i punti.',
        rewardBadge: '+100 XP Bonifica',
        pinAccent: 'bg-[#1E6F46]',
        ringColor: 'border-[#1E6F46]/45',
    },
    raid: {
        label: 'Clean Raid',
        shortTag: 'Area 50m – 1 km • Comune',
        headline: 'Guida una bonifica collettiva',
        subline:
            'Delimiti l’area operativa, ricevi la validazione del Comune e registri i Raid Svolti.',
        rewardBadge: 'Attestato + Vantaggi reali',
        pinAccent: 'bg-[#D97706]',
        ringColor: 'border-[#D97706]/45',
    },
};

export function LandingPage({ onExploreMapGuest, stats }: LandingPageProps) {
    const [activeMode, setActiveMode] = useState<FieldMode>('cleanup');
    const [monthlyCleanups, setMonthlyCleanups] = useState<number>(8);

    const currentMode = FIELD_MODES[activeMode];
    const simulatedXp = monthlyCleanups * 100 + Math.floor(monthlyCleanups / 4) * 150;
    const explorerRank =
        simulatedXp >= 1600
            ? 'Guardiano del Territorio'
            : simulatedXp >= 800
                ? 'Sentinella Attiva'
                : 'Esploratore sul Campo';

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] flex flex-col overflow-x-hidden">
            {/* =================================================================
          HEADER
         ================================================================= */}
            <header className="sticky top-0 z-40 bg-[#FAF8F3]/92 backdrop-blur-md border-b border-[#E2DDD2]">
                <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-2xl bg-[#1E6F46] text-white flex items-center justify-center shadow-xs">
                            <Compass className="w-5 h-5 stroke-[2.3]" />
                        </div>
                        <div>
                            <span className="font-black text-sm tracking-tight text-[#17261E] block leading-none">
                                Eco-Radar
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E6F46] block mt-0.5">
                                Passaporto Spedizione
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onExploreMapGuest}
                            className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] text-xs font-extrabold px-3 py-2 rounded-xl transition cursor-pointer"
                        >
                            Mappa Live
                        </button>
                        <Link
                            href="/login"
                            className="bg-[#1E6F46] hover:bg-[#175736] text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-xs transition"
                        >
                            Accedi
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-6 pb-20 space-y-11">
                {/* =================================================================
            1. HERO CON RADAR OPERATIVO INTERATTIVO
           ================================================================= */}
                <section className="space-y-5">
                    <div className="space-y-3">
                        <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-[10.5px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                            <Radar className="w-3.5 h-3.5" />
                            <span>Esplorazione Civica &amp; Bonifiche</span>
                        </div>

                        <h1 className="text-3xl sm:text-[42px] font-black text-[#17261E] leading-[1.06] tracking-tight">
                            Segnala sul campo, ripulisci il territorio,{' '}
                            <span className="text-[#1E6F46]">ottieni valore vero.</span>
                        </h1>

                        <p className="text-sm text-[#5C6B63] leading-relaxed max-w-xl">
                            Eco-Radar unisce mappa territoriale, 101 specie nell&apos;Eco-Dex e Clean
                            Raid validati dai Comuni. L&apos;Esperienza zaino (XP) che accumuli non resta
                            chiusa in un punteggio: può diventare agevolazione reale e attestato
                            digitale.
                        </p>
                    </div>

                    {/* CTA Principali */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <Link
                            href="/login"
                            className="bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold text-xs py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 shadow-sm transition"
                        >
                            <span>Crea Passaporto Esploratore</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>

                        <button
                            type="button"
                            onClick={onExploreMapGuest}
                            className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-extrabold text-xs py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer"
                        >
                            <MapPin className="w-4 h-4 text-[#D93848]" />
                            <span>Apri Mappa Territoriale</span>
                        </button>
                    </div>

                    {/* Console Radar Interattiva (selettore a 3 modalità sul campo) */}
                    <div className="bg-white border border-[#E2DDD2] rounded-4xl overflow-hidden shadow-[0_12px_32px_rgba(23,38,30,0.08)]">
                        <div className="relative h-52 bg-[#E5EFE9] border-b border-[#E2DDD2] p-4 flex flex-col justify-between overflow-hidden">
                            {/* Reticolo cartografico + onde radar */}
                            <svg
                                className="absolute inset-0 w-full h-full pointer-events-none"
                                viewBox="0 0 600 220"
                                fill="none"
                                preserveAspectRatio="xMidYMid slice"
                            >
                                <rect width="600" height="220" fill="#E8F0EB" />
                                <path
                                    d="M-20 175 C 140 148, 280 195, 440 158 C 520 140, 565 162, 620 146 L 620 240 L -20 240 Z"
                                    fill="#CBE3F0"
                                />
                                <path
                                    d="M-20 55 C 140 25, 290 95, 460 48 C 530 28, 575 55, 620 42"
                                    stroke="#17261E"
                                    strokeOpacity="0.12"
                                    strokeWidth="1.5"
                                />
                                <circle
                                    cx="300"
                                    cy="108"
                                    r="42"
                                    stroke="#1E6F46"
                                    strokeOpacity="0.28"
                                    strokeWidth="1.5"
                                />
                                <circle
                                    cx="300"
                                    cy="108"
                                    r="78"
                                    stroke="#1E6F46"
                                    strokeOpacity="0.22"
                                    strokeWidth="1.5"
                                    strokeDasharray="5 5"
                                />
                            </svg>

                            {/* Selettore modalità in alto */}
                            <div className="relative z-10 flex items-center justify-between gap-2">
                                <div className="inline-flex bg-white/95 backdrop-blur-xs border border-[#E2DDD2] rounded-2xl p-1 gap-1 shadow-2xs">
                                    {(['discovery', 'cleanup', 'raid'] as FieldMode[]).map((modeKey) => {
                                        const isSelected = activeMode === modeKey;
                                        return (
                                            <button
                                                key={modeKey}
                                                type="button"
                                                onClick={() => setActiveMode(modeKey)}
                                                className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${isSelected
                                                        ? 'bg-[#17261E] text-white shadow-2xs'
                                                        : 'text-[#5C6B63] hover:text-[#17261E]'
                                                    }`}
                                            >
                                                {FIELD_MODES[modeKey].label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <span className="hidden sm:inline-flex bg-white/95 border border-[#E2DDD2] text-[#17261E] text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                                    {currentMode.shortTag}
                                </span>
                            </div>

                            {/* Pin centrale pulsante */}
                            <div className="relative z-10 flex flex-col items-center justify-center my-auto">
                                <div
                                    className={`relative flex items-center justify-center w-14 h-14 rounded-full border-2 ${currentMode.ringColor}`}
                                >
                                    <span
                                        className={`absolute inset-0 rounded-full opacity-25 animate-ping ${currentMode.pinAccent}`}
                                    />
                                    <div
                                        className={`relative w-10 h-10 rounded-full ${currentMode.pinAccent} text-white border-2 border-white shadow-md flex items-center justify-center`}
                                    >
                                        {activeMode === 'discovery' && <Camera className="w-4 h-4" />}
                                        {activeMode === 'cleanup' && <CheckCircle2 className="w-4 h-4" />}
                                        {activeMode === 'raid' && <Flag className="w-4 h-4" />}
                                    </div>
                                </div>
                            </div>

                            {/* Badge ricompensa in basso a sinistra */}
                            <div className="relative z-10 flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 bg-[#17261E] text-white text-[10.5px] font-extrabold px-3 py-1 rounded-full shadow-xs">
                                    <Sparkles className="w-3 h-3 text-[#FDE68A]" />
                                    <span>{currentMode.rewardBadge}</span>
                                </span>

                                {stats && (
                                    <span className="bg-white/95 border border-[#E2DDD2] text-[#5C6B63] text-[10.5px] font-bold px-3 py-1 rounded-full">
                                        {stats.reportsCount} segnalazioni • {stats.cleanedCount} bonificate
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Dettaglio dinamico della modalità selezionata */}
                        <div className="p-5 bg-[#FAF8F3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <h2 className="text-base font-extrabold text-[#17261E]">
                                    {currentMode.headline}
                                </h2>
                                <p className="text-xs text-[#5C6B63] leading-relaxed max-w-md">
                                    {currentMode.subline}
                                </p>
                            </div>

                            <Link
                                href="/login"
                                className="shrink-0 bg-[#1E6F46] hover:bg-[#175736] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 transition"
                            >
                                <span>Inizia ora</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* =================================================================
            2. SIMULATORE VANTAGGI REALI & ATTESTATI
           ================================================================= */}
                <section className="bg-white border border-[#E2DDD2] rounded-4xl p-5 sm:p-6 shadow-[0_8px_24px_rgba(23,38,30,0.06)] space-y-5">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D97706]">
                                Valore nella vita reale
                            </span>
                            <h2 className="text-xl font-black text-[#17261E] mt-0.5">
                                I tuoi XP non restano chiusi dentro il gioco
                            </h2>
                        </div>
                        <div className="w-10 h-10 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/30 text-[#D97706] flex items-center justify-center shrink-0">
                            <Gift className="w-5 h-5" />
                        </div>
                    </div>

                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-4 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <label
                                htmlFor="xp-simulator-slider"
                                className="text-xs font-extrabold text-[#17261E]"
                            >
                                Simula le tue bonifiche mensili:
                            </label>
                            <span className="bg-[#17261E] text-white text-xs font-black px-3 py-1 rounded-full">
                                {monthlyCleanups} {monthlyCleanups === 1 ? 'bonifica' : 'bonifiche'}
                            </span>
                        </div>

                        <input
                            id="xp-simulator-slider"
                            type="range"
                            min={1}
                            max={20}
                            value={monthlyCleanups}
                            onChange={(e) => setMonthlyCleanups(Number(e.target.value))}
                            className="w-full accent-[#1E6F46] cursor-pointer"
                        />

                        <div className="grid grid-cols-2 gap-2.5">
                            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold uppercase text-[#5C6B63]">
                                    Esperienza Zaino
                                </div>
                                <div className="text-lg font-black text-[#1E6F46] mt-0.5">
                                    +{simulatedXp.toLocaleString('it-IT')} XP
                                </div>
                            </div>

                            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3">
                                <div className="text-[10px] font-bold uppercase text-[#5C6B63]">
                                    Profilo Passaporto
                                </div>
                                <div className="text-xs font-extrabold text-[#D97706] mt-1 flex items-center gap-1">
                                    <Flame className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{explorerRank}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-4 space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E6F46]">
                                <Store className="w-4 h-4" />
                                <span>Agevolazioni Territoriali</span>
                            </div>
                            <p className="text-xs text-[#5C6B63] leading-relaxed">
                                Nei Comuni aderenti gli XP possono tradursi in{' '}
                                <strong className="text-[#17261E]">sconti in attività locali</strong> o{' '}
                                <strong className="text-[#17261E]">agevolazioni comunali</strong>{' '}
                                valutate insieme all&apos;Amministrazione.
                            </p>
                        </div>

                        <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-4 space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D97706]">
                                <Award className="w-4 h-4" />
                                <span>Attestato Digitale Clean Raid</span>
                            </div>
                            <p className="text-xs text-[#5C6B63] leading-relaxed">
                                Ogni <strong className="text-[#17261E]">Clean Raid svolto</strong> e
                                validato può rilasciare un{' '}
                                <strong className="text-[#17261E]">attestato digitale brandizzato</strong>{' '}
                                per scuole, gruppi civici o volontariato.
                            </p>
                        </div>
                    </div>
                </section>

                {/* =================================================================
            3. CHIUSURA CON VALIDAZIONE COMUNI
           ================================================================= */}
                <section className="bg-[#17261E] text-[#FAF8F3] rounded-4xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#FDE68A]">
                            <ShieldCheck className="w-4 h-4" />
                            <span>Collaborazione con i Comuni</span>
                        </div>
                        <h3 className="text-lg font-black leading-snug">
                            Pronto a mappare e bonificare la tua zona?
                        </h3>
                        <p className="text-xs text-[#E2DDD2]/85 leading-relaxed">
                            Entra nella mappa ospite per vedere i punti attivi oppure crea il tuo
                            Passaporto Spedizione.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={onExploreMapGuest}
                            className="bg-white/10 hover:bg-white/15 text-white border border-white/20 font-extrabold text-xs px-4 py-3 rounded-2xl cursor-pointer transition"
                        >
                            Mappa Live
                        </button>
                        <Link
                            href="/login"
                            className="bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold text-xs px-5 py-3 rounded-2xl inline-flex items-center gap-1.5 transition"
                        >
                            <Trophy className="w-4 h-4 text-[#FDE68A]" />
                            <span>Inizia Ora</span>
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}

export default LandingPage;