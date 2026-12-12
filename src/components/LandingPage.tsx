'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight,
    BookOpen,
    Camera,
    CheckCircle2,
    Compass,
    Droplets,
    Flag,
    Flame,
    MapPin,
    Maximize2,
    ShieldCheck,
    Sparkles,
    Trophy,
    Users,
} from 'lucide-react';

interface LandingPageProps {
    onExploreMapGuest: () => void;
    stats?: {
        reportsCount: number;
        cleanedCount: number;
        raidsCount: number;
    };
}

type PinPreviewKey = 'discovery' | 'cleaned' | 'raid' | 'stop';

const PIN_PREVIEWS: Record<
    PinPreviewKey,
    {
        badge: string;
        badgeClass: string;
        title: string;
        meta: string;
        description: string;
        xpNote: string;
        ctaLabel: string;
    }
> = {
    discovery: {
        badge: '1ª Scoperta attiva',
        badgeClass: 'bg-[#FEE2E2] text-[#D93848] border-[#D93848]/30',
        title: '#014 • Flacone in Plastica',
        meta: 'Segnalato con Scanner AI • Raggio verifica 60m',
        description:
            'Ogni prima segnalazione di una specie sblocca la scheda nell’Eco-Dex e fissa un pin sulla mappa. Chiunque passi sul posto può raccogliere il rifiuto e verificarne la bonifica.',
        xpNote: '+50 XP Segnalazione • +100 XP Bonifica',
        ctaLabel: 'Scansiona o Bonifica',
    },
    cleaned: {
        badge: '1ª Scoperta bonificata',
        badgeClass: 'bg-[#E6F4EC] text-[#1E6F46] border-[#1E6F46]/30',
        title: '#014 • Area Ripulita',
        meta: 'Confronto fotografico Prima / Dopo verificato',
        description:
            'La pulizia sul posto viene certificata tramite GPS (entro 60m) e scatto fotografico dal vivo. La mappa conserva la memoria storica della bonifica effettuata.',
        xpNote: '+100 XP accreditati nello zaino',
        ctaLabel: 'Vedi come funziona',
    },
    raid: {
        badge: 'Clean Raid • Validato dal Comune',
        badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40',
        title: 'Bonifica Sentiero Fluviale',
        meta: 'Area operativa: raggio 350 m • 4 segnalazioni incluse',
        description:
            'I Clean Raid nascono da una segnalazione attiva, coprono un raggio fino a 1 km e vengono validati dal Comune per garantire il ritiro dei sacchi raccolti.',
        xpNote: '+150 XP Organizzatore • +100 XP Partecipanti',
        ctaLabel: 'Esplora i Clean Raid',
    },
    stop: {
        badge: 'Clean Stop • Supporto',
        badgeClass: 'bg-[#E0F2FE] text-[#0284C7] border-[#0284C7]/30',
        title: 'Fontana & Punto Deposito Sacchi',
        meta: 'Infrastruttura territoriale mappata',
        description:
            'Punti acqua potabile, isole ecologiche e stazioni di raccolta sacchi segnalati dagli Enti per supportare gli Esploratori durante le uscite e i Clean Raid.',
        xpNote: 'Indicazioni stradali dirette su mappa',
        ctaLabel: 'Apri Mappa Radar',
    },
};

export function LandingPage({ onExploreMapGuest, stats }: LandingPageProps) {
    const [selectedPin, setSelectedPin] = useState<PinPreviewKey>('discovery');
    const activePreview = PIN_PREVIEWS[selectedPin];

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] flex flex-col">
            {/* Top Bar compatta */}
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3">
                <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#E6F4EC] border-2 border-[#1E6F46] text-[#1E6F46] flex items-center justify-center shrink-0">
                            <Compass className="w-4 h-4 stroke-[2.4]" />
                        </div>
                        <div>
                            <span className="font-extrabold text-sm text-[#17261E] block leading-tight">
                                Eco-Radar
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E6F46] block">
                                Passaporto Spedizione
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onExploreMapGuest}
                            className="bg-[#F3EFE6] hover:bg-[#E2DDD2] text-[#17261E] text-xs font-bold px-3 py-2 rounded-xl transition cursor-pointer"
                        >
                            Mappa Live
                        </button>
                        <Link
                            href="/login"
                            className="bg-[#1E6F46] hover:bg-[#175736] text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-2xs transition"
                        >
                            Accedi
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1 max-w-2xl mx-auto w-full px-4 pt-6 pb-16 space-y-8">
                {/* =================================================================
            1. APERTURA EDITORIALE PULITA (SENZA BOX INGLOBANTE)
           ================================================================= */}
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-[10.5px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                            <Sparkles className="w-3 h-3" />
                            Esplorazione &amp; Tutela Territoriale
                        </span>
                        <span className="inline-flex items-center gap-1 bg-[#F3EFE6] border border-[#E2DDD2] text-[#5C6B63] text-[10.5px] font-bold px-3 py-1 rounded-full">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#1E6F46]" />
                            Validazione Comuni
                        </span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-black text-[#17261E] leading-[1.12] tracking-tight">
                        Segnala i rifiuti con l&apos;AI, completa l&apos;Eco-Dex e bonifica con i Clean
                        Raid.
                    </h1>

                    <p className="text-sm text-[#5C6B63] leading-relaxed max-w-xl">
                        Eco-Radar trasforma ogni uscita sul territorio in una missione: fotografa una
                        specie di rifiuto per georeferenziarla sulla mappa, verifica la pulizia sul
                        posto o organizza un Clean Raid su area vasta insieme al tuo Comune.
                    </p>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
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
                </section>

                {/* =================================================================
            2. PALCOSCENICO MAPPA INTERATTIVA (TOCCA I PIN PER ESPLORARE)
           ================================================================= */}
                <section className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                            Tocca un pin per scoprire i livelli della mappa
                        </span>
                        {stats && (
                            <span className="text-[11px] font-bold text-[#1E6F46]">
                                {stats.reportsCount} segnalazioni • {stats.cleanedCount} bonificate
                            </span>
                        )}
                    </div>

                    <div className="bg-white border border-[#E2DDD2] rounded-3xl overflow-hidden shadow-[0_10px_28px_rgba(23,38,30,0.08)]">
                        {/* Area Mappa Satellitare / Topografica Interattiva */}
                        <div className="relative h-64 bg-[#E6EFE9] border-b border-[#E2DDD2] p-4 select-none overflow-hidden">
                            {/* Sfondo cartografico vettoriale */}
                            <svg
                                className="absolute inset-0 w-full h-full pointer-events-none"
                                viewBox="0 0 600 280"
                                fill="none"
                                preserveAspectRatio="xMidYMid slice"
                            >
                                <rect width="600" height="280" fill="#E9F1EC" />
                                {/* Fiume / Costa */}
                                <path
                                    d="M-30 220 C 120 190, 240 250, 390 210 C 490 185, 550 215, 630 195 L 630 290 L -30 290 Z"
                                    fill="#CBE3F0"
                                />
                                {/* Sentieri e curve altimetriche */}
                                <path
                                    d="M-20 65 C 130 25, 270 115, 430 65 C 510 40, 560 75, 620 55"
                                    stroke="#1E6F46"
                                    strokeOpacity="0.2"
                                    strokeWidth="2"
                                />
                                <path
                                    d="M-20 135 C 150 95, 310 175, 470 120 C 530 100, 575 125, 620 110"
                                    stroke="#1E6F46"
                                    strokeOpacity="0.15"
                                    strokeWidth="1.5"
                                    strokeDasharray="6 6"
                                />
                                {/* Cerchio Area Operativa Clean Raid */}
                                <circle
                                    cx="435"
                                    cy="108"
                                    r="66"
                                    fill="#D97706"
                                    fillOpacity={selectedPin === 'raid' ? '0.18' : '0.08'}
                                    stroke="#D97706"
                                    strokeOpacity="0.55"
                                    strokeWidth="2"
                                    strokeDasharray="5 4"
                                />
                            </svg>

                            {/* Pin 1: 1ª Scoperta attiva */}
                            <button
                                type="button"
                                onClick={() => setSelectedPin('discovery')}
                                className={`absolute top-6 left-5 z-10 inline-flex flex-col items-start transition-transform cursor-pointer ${selectedPin === 'discovery' ? 'scale-105' : 'opacity-90 hover:opacity-100'
                                    }`}
                            >
                                <div
                                    className={`bg-[#D93848] text-white border-2 rounded-xl px-2.5 py-1 shadow-md flex items-center gap-1.5 ${selectedPin === 'discovery'
                                            ? 'border-white ring-4 ring-[#D93848]/25'
                                            : 'border-white/85'
                                        }`}
                                >
                                    <span className="text-xs">📍</span>
                                    <div className="text-left leading-tight">
                                        <div className="text-[8px] font-extrabold uppercase opacity-90">
                                            1ª Scoperta • #014
                                        </div>
                                        <div className="text-[10.5px] font-bold">Plastica (+50 XP)</div>
                                    </div>
                                </div>
                                <div className="w-2.5 h-2.5 rounded-full bg-[#D93848] border-2 border-white ml-2.5 mt-0.5" />
                            </button>

                            {/* Pin 2: Clean Raid */}
                            <button
                                type="button"
                                onClick={() => setSelectedPin('raid')}
                                className={`absolute top-12 right-5 z-10 inline-flex flex-col items-start transition-transform cursor-pointer ${selectedPin === 'raid' ? 'scale-105' : 'opacity-90 hover:opacity-100'
                                    }`}
                            >
                                <div
                                    className={`bg-[#D97706] text-white border-2 rounded-xl px-2.5 py-1 shadow-md flex items-center gap-1.5 ${selectedPin === 'raid'
                                            ? 'border-white ring-4 ring-[#D97706]/25'
                                            : 'border-white/85'
                                        }`}
                                >
                                    <span className="text-xs">🚩</span>
                                    <div className="text-left leading-tight">
                                        <div className="text-[8px] font-extrabold uppercase opacity-90">
                                            Clean Raid • Area 350m
                                        </div>
                                        <div className="text-[10.5px] font-bold">Validato Comune</div>
                                    </div>
                                </div>
                                <div className="w-2.5 h-2.5 rounded-full bg-[#D97706] border-2 border-white ml-2.5 mt-0.5" />
                            </button>

                            {/* Pin 3: 1ª Scoperta bonificata */}
                            <button
                                type="button"
                                onClick={() => setSelectedPin('cleaned')}
                                className={`absolute bottom-6 left-8 z-10 inline-flex flex-col items-start transition-transform cursor-pointer ${selectedPin === 'cleaned' ? 'scale-105' : 'opacity-90 hover:opacity-100'
                                    }`}
                            >
                                <div
                                    className={`bg-[#1E6F46] text-white border-2 rounded-full px-3 py-1 shadow-md flex items-center gap-1.5 ${selectedPin === 'cleaned'
                                            ? 'border-white ring-4 ring-[#1E6F46]/25'
                                            : 'border-white/85'
                                        }`}
                                >
                                    <span className="text-xs">✅</span>
                                    <span className="text-[10px] font-bold">1ª Scoperta bonificata</span>
                                </div>
                                <div className="w-2.5 h-2.5 rounded-full bg-[#1E6F46] border-2 border-white ml-3 mt-0.5" />
                            </button>

                            {/* Pin 4: Clean Stop */}
                            <button
                                type="button"
                                onClick={() => setSelectedPin('stop')}
                                className={`absolute bottom-5 right-7 z-10 inline-flex flex-col items-start transition-transform cursor-pointer ${selectedPin === 'stop' ? 'scale-105' : 'opacity-90 hover:opacity-100'
                                    }`}
                            >
                                <div
                                    className={`bg-[#0284C7] text-white border-2 rounded-xl px-2.5 py-1 shadow-md flex items-center gap-1.5 ${selectedPin === 'stop'
                                            ? 'border-white ring-4 ring-[#0284C7]/25'
                                            : 'border-white/85'
                                        }`}
                                >
                                    <span className="text-xs">💧</span>
                                    <div className="text-left leading-tight">
                                        <div className="text-[10px] font-bold">Clean Stop</div>
                                        <div className="text-[8.5px] opacity-90">Fontana &amp; Raccolta</div>
                                    </div>
                                </div>
                                <div className="w-2.5 h-2.5 rounded-full bg-[#0284C7] border-2 border-white ml-2.5 mt-0.5" />
                            </button>
                        </div>

                        {/* Scheda contestuale del pin selezionato (identica allo stile RadarMap) */}
                        <div className="p-4 sm:p-5 bg-[#FAF8F3] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                    className={`inline-flex items-center gap-1.5 border text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${activePreview.badgeClass}`}
                                >
                                    {activePreview.badge}
                                </span>
                                <span className="text-[11px] font-extrabold text-[#1E6F46]">
                                    {activePreview.xpNote}
                                </span>
                            </div>

                            <div>
                                <h2 className="text-base font-extrabold text-[#17261E]">
                                    {activePreview.title}
                                </h2>
                                <p className="text-[11px] font-semibold text-[#5C6B63] mt-0.5">
                                    {activePreview.meta}
                                </p>
                            </div>

                            <p className="text-xs text-[#5C6B63] leading-relaxed">
                                {activePreview.description}
                            </p>
                        </div>
                    </div>
                </section>

                {/* =================================================================
            3. IL FLUSSO SUL CAMPO (TIMELINE VERTICALE CONTINUA)
           ================================================================= */}
                <section className="space-y-4">
                    <div className="px-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1E6F46]">
                            Guida Operativa
                        </span>
                        <h2 className="text-lg font-extrabold text-[#17261E]">
                            Come funziona Eco-Radar sul campo
                        </h2>
                    </div>

                    <div className="relative pl-7 space-y-5 before:content-[''] before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E2DDD2]">
                        {/* Step 1 */}
                        <div className="relative">
                            <span className="absolute -left-7 top-0.5 w-6 h-6 rounded-full bg-[#D93848] text-white text-xs font-black flex items-center justify-center shadow-2xs">
                                1
                            </span>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <Camera className="w-4 h-4 text-[#D93848]" />
                                    <h3 className="text-sm font-extrabold text-[#17261E]">
                                        Scanner AI &amp; Segnalazione
                                    </h3>
                                </div>
                                <p className="text-xs text-[#5C6B63] leading-relaxed">
                                    Scatta una foto al rifiuto: l&apos;AI riconosce la <strong>Specie</strong>{' '}
                                    tra le 101 voci del catalogo (incluso il reperto fuori catalogo{' '}
                                    <strong>#101</strong>), registra la posizione GPS e aggiunge{' '}
                                    <strong>Esperienza zaino (XP)</strong> e <strong>Serie attiva</strong>.
                                </p>
                            </div>
                        </div>

                        {/* Step 2 */}
                        <div className="relative">
                            <span className="absolute -left-7 top-0.5 w-6 h-6 rounded-full bg-[#1E6F46] text-white text-xs font-black flex items-center justify-center shadow-2xs">
                                2
                            </span>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-[#1E6F46]" />
                                    <h3 className="text-sm font-extrabold text-[#17261E]">
                                        Eco-Dex &amp; Verifica pulizia sul posto
                                    </h3>
                                </div>
                                <p className="text-xs text-[#5C6B63] leading-relaxed">
                                    Ogni specie catalogata sblocca la sua scheda nell&apos;
                                    <strong>Eco-Dex</strong>. Raggiungendo il punto segnalato (entro 60m) e
                                    scattando la foto dell&apos;area ripulita ottieni{' '}
                                    <strong>+100 XP</strong> di bonifica verificata.
                                </p>
                            </div>
                        </div>

                        {/* Step 3 */}
                        <div className="relative">
                            <span className="absolute -left-7 top-0.5 w-6 h-6 rounded-full bg-[#D97706] text-white text-xs font-black flex items-center justify-center shadow-2xs">
                                3
                            </span>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <Flag className="w-4 h-4 text-[#D97706]" />
                                    <h3 className="text-sm font-extrabold text-[#17261E]">
                                        Clean Raid su Area Vasta &amp; Validazione Comune
                                    </h3>
                                </div>
                                <p className="text-xs text-[#5C6B63] leading-relaxed">
                                    Partendo da una segnalazione attiva, imposta un&apos;
                                    <strong>Area operativa</strong> da 50m a 1 km. Dopo l&apos;approvazione
                                    del Comune, gli Esploratori si iscrivono e alla chiusura ricevono XP e il
                                    distintivo <strong>Raid Svolti</strong> nel Profilo.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* =================================================================
            4. RIEPILOGO ELEMENTI DELL'ECOSISTEMA (GRIGLIA COMPATTA)
           ================================================================= */}
                <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 space-y-1">
                        <BookOpen className="w-4 h-4 text-[#1E6F46]" />
                        <div className="text-xs font-extrabold text-[#17261E]">101 Specie</div>
                        <div className="text-[10.5px] text-[#5C6B63]">Catalogo Eco-Dex</div>
                    </div>

                    <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 space-y-1">
                        <Maximize2 className="w-4 h-4 text-[#D97706]" />
                        <div className="text-xs font-extrabold text-[#17261E]">50m – 1 km</div>
                        <div className="text-[10.5px] text-[#5C6B63]">Area Clean Raid</div>
                    </div>

                    <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 space-y-1">
                        <Flame className="w-4 h-4 text-[#D93848]" />
                        <div className="text-xs font-extrabold text-[#17261E]">Gradi &amp; Toppe</div>
                        <div className="text-[10.5px] text-[#5C6B63]">Passaporto &amp; XP</div>
                    </div>

                    <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 space-y-1">
                        <Droplets className="w-4 h-4 text-[#0284C7]" />
                        <div className="text-xs font-extrabold text-[#17261E]">Clean Stop</div>
                        <div className="text-[10.5px] text-[#5C6B63]">Acqua &amp; Raccolta</div>
                    </div>
                </section>

                {/* =================================================================
            5. CHIUSURA CON INVITO ALLA SPEDIZIONE
           ================================================================= */}
                <section className="bg-[#E6F4EC] border border-[#1E6F46]/30 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#1E6F46]">
                            <Trophy className="w-4 h-4" />
                            <span>Passaporto Spedizione Gratuito</span>
                        </div>
                        <h3 className="text-base font-extrabold text-[#17261E]">
                            Inizia a catalogare il tuo territorio
                        </h3>
                        <p className="text-xs text-[#5C6B63]">
                            Registrati per salvare le scoperte nell&apos;Eco-Dex e partecipare ai Clean
                            Raid.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <Link
                            href="/login"
                            className="flex-1 sm:flex-initial bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold text-xs px-5 py-3 rounded-2xl text-center transition"
                        >
                            Inizia Ora
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}

export default LandingPage;