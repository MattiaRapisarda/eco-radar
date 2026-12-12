'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { CodexSpecies } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import {
    BookOpen,
    Compass,
    Search,
    Lock,
    Sparkles,
    Camera,
    X,
    AlertTriangle,
    Calendar,
    Hash,
    CheckCircle2,
    Filter,
    ShieldAlert,
} from 'lucide-react';

interface UserDiscovery {
    species_id: string;
    times_found: number;
    first_found_at: string;
}

type StatusFilter = 'all' | 'unlocked' | 'locked';

const RARITY_STYLES: Record<
    string,
    { badge: string; border: string; label: string; defaultXp: number }
> = {
    Comune: {
        badge: 'bg-[#F3EFE6] text-[#5C6B63] border-[#E2DDD2]',
        border: 'border-[#E2DDD2]',
        label: 'Comune',
        defaultXp: 30,
    },
    'Non Comune': {
        badge: 'bg-[#E6F4EC] text-[#1E6F46] border-[#1E6F46]/30',
        border: 'border-[#1E6F46]/35',
        label: 'Non Comune',
        defaultXp: 60,
    },
    Raro: {
        badge: 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40',
        border: 'border-[#D97706]/45',
        label: 'Raro',
        defaultXp: 100,
    },
    Epico: {
        badge: 'bg-[#EDE9FE] text-[#6D28D9] border-[#8B5CF6]/40',
        border: 'border-[#7C3AED]/45',
        label: 'Epico',
        defaultXp: 175,
    },
    Leggendario: {
        badge: 'bg-[#FEE2E2] text-[#D93848] border-[#D93848]/35',
        border: 'border-[#D93848]/45',
        label: 'Leggendario',
        defaultXp: 300,
    },
};

const CATEGORY_FALLBACK_ICONS: Record<string, string> = {
    Bevande: '🥤',
    'Carta & Cartone': '📦',
    'Edilizia & Inerti': '🧱',
    'Elettronica (RAEE)': '🔌',
    'Food & Takeaway': '🥡',
    'Ingombranti & Varie': '🛋️',
    'Micro-rifiuti': '🚬',
    'Pesca & Mare': '🕸️',
    'Plastica & Imballaggi': '🧴',
    'Sacchi & Cumuli': '🛍️',
    'Sanitario & Igiene': '🩹',
    'Tessili & Abbigliamento': '👟',
    'Veicoli & Gomma': '🛞',
    'Verde & Giardinaggio': '🌿',
    Vetro: '🍾',
};

function getRarityStyle(rarity?: string) {
    if (!rarity) return RARITY_STYLES.Comune;
    return RARITY_STYLES[rarity] || RARITY_STYLES.Comune;
}

function getSpeciesXp(species: CodexSpecies): number {
    if (typeof species.xp_report === 'number' && species.xp_report > 0) {
        return species.xp_report;
    }
    if (typeof species.base_xp === 'number' && species.base_xp > 0) {
        return species.base_xp;
    }
    return getRarityStyle(species.rarity).defaultXp;
}

function getSpeciesHazard(species: CodexSpecies): number {
    if (
        typeof species.hazard_level === 'number' &&
        species.hazard_level >= 1 &&
        species.hazard_level <= 5
    ) {
        return species.hazard_level;
    }

    if (
        species.triggers_raid ||
        ['Elettronica (RAEE)', 'Sanitario & Igiene'].includes(species.category)
    ) {
        return 5;
    }
    if (
        ['Edilizia & Inerti', 'Pesca & Mare', 'Veicoli & Gomma'].includes(
            species.category
        )
    ) {
        return 4;
    }

    switch (species.rarity) {
        case 'Leggendario':
            return 5;
        case 'Epico':
            return 4;
        case 'Raro':
            return 3;
        case 'Non Comune':
            return 2;
        default:
            return 1;
    }
}

function getHazardLabel(level: number): string {
    switch (level) {
        case 1:
            return 'Basso';
        case 2:
            return 'Moderato';
        case 3:
            return 'Persistente';
        case 4:
            return 'Alto';
        case 5:
            return 'Critico';
        default:
            return 'Medio';
    }
}

function getCategoryEmoji(category?: string): string {
    if (!category) return '🗑️';
    if (CATEGORY_FALLBACK_ICONS[category]) {
        return CATEGORY_FALLBACK_ICONS[category];
    }
    const match = Object.entries(CATEGORY_FALLBACK_ICONS).find(([key]) =>
        category.toLowerCase().includes(key.toLowerCase())
    );
    return match ? match[1] : '🗑️';
}

function SpeciesArtwork({
    species,
    unlocked,
    size = 'card',
}: {
    species: CodexSpecies;
    unlocked: boolean;
    size?: 'card' | 'modal';
}) {
    const containerDimensions =
        size === 'modal' ? 'w-24 h-24 rounded-2xl' : 'w-16 h-16 rounded-2xl';
    const emojiSize = size === 'modal' ? 'text-4xl' : 'text-3xl';

    return (
        <div
            className={`${containerDimensions} relative flex items-center justify-center shrink-0 border transition-all duration-300 overflow-hidden ${unlocked
                    ? 'bg-[#FAF8F3] border-[#1E6F46]/25 shadow-2xs'
                    : 'bg-[#E8E3D7]/75 border-[#D6CFC0]'
                }`}
        >
            <span
                aria-hidden="true"
                className={`${emojiSize} leading-none transition-all duration-300 select-none ${unlocked
                        ? 'grayscale-0 opacity-100 scale-100'
                        : 'grayscale opacity-40 contrast-125 scale-95'
                    }`}
            >
                {getCategoryEmoji(species.category)}
            </span>

            {!unlocked && (
                <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#FAF8F3]/90 border border-[#E2DDD2] flex items-center justify-center">
                    <Lock className="w-2.5 h-2.5 text-[#5C6B63]" />
                </span>
            )}
        </div>
    );
}

export default function DexClient() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [speciesList, setSpeciesList] = useState<CodexSpecies[]>([]);
    const [discoveriesMap, setDiscoveriesMap] = useState<Record<string, UserDiscovery>>({});
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    // Filtri
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [categoryFilter, setCategoryFilter] = useState<string>('Tutte');

    // Scheda dettaglio selezionata
    const [selectedSpecies, setSelectedSpecies] = useState<CodexSpecies | null>(null);

    useEffect(() => {
        async function loadDexData() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                setIsLoggedIn(Boolean(user));

                const speciesPromise = supabase
                    .from('codex_species')
                    .select('*')
                    .order('dex_number', { ascending: true });

                const userDexPromise = user
                    ? supabase
                        .from('user_codex')
                        .select('species_id, times_found, first_found_at')
                        .eq('user_id', user.id)
                    : Promise.resolve({ data: [] });

                const [speciesRes, userDexRes] = await Promise.all([speciesPromise, userDexPromise]);

                if (speciesRes.data) {
                    setSpeciesList(speciesRes.data as CodexSpecies[]);
                }

                if (userDexRes.data) {
                    const map: Record<string, UserDiscovery> = {};
                    for (const row of userDexRes.data as UserDiscovery[]) {
                        if (row.species_id) {
                            map[row.species_id] = row;
                        }
                    }
                    setDiscoveriesMap(map);
                }
            } finally {
                setLoading(false);
            }
        }

        loadDexData();
    }, [supabase]);

    const unlockedCount = Object.keys(discoveriesMap).length;
    const totalSpecies = speciesList.length > 0 ? speciesList.length : 100;
    const completionPct = Math.min(100, Math.round((unlockedCount / totalSpecies) * 100));

    const categories = useMemo(() => {
        const unique = Array.from(new Set(speciesList.map((s) => s.category).filter(Boolean)));
        return ['Tutte', ...unique];
    }, [speciesList]);

    const filteredSpecies = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return speciesList.filter((sp) => {
            const isUnlocked = Boolean(discoveriesMap[sp.species_id]);

            if (statusFilter === 'unlocked' && !isUnlocked) return false;
            if (statusFilter === 'locked' && isUnlocked) return false;

            if (categoryFilter !== 'Tutte' && sp.category !== categoryFilter) {
                return false;
            }

            if (q) {
                const formattedNum = String(sp.dex_number).padStart(3, '0');
                const matchesNum = formattedNum.includes(q) || String(sp.dex_number) === q;
                const matchesCategory = sp.category.toLowerCase().includes(q);
                const matchesName = isUnlocked && sp.name.toLowerCase().includes(q);
                return matchesNum || matchesCategory || matchesName;
            }

            return true;
        });
    }, [speciesList, discoveriesMap, statusFilter, categoryFilter, searchQuery]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                <p className="text-xs font-semibold text-[#5C6B63]">Consultazione catalogo Eco-Dex...</p>
            </div>
        );
    }

    const selectedDiscovery = selectedSpecies
        ? discoveriesMap[selectedSpecies.species_id]
        : undefined;
    const isSelectedUnlocked = Boolean(selectedDiscovery);
    const selectedHazardLevel = selectedSpecies ? getSpeciesHazard(selectedSpecies) : 3;

    const statusTabs: { id: StatusFilter; label: string }[] = [
        { id: 'all', label: `Tutte (${totalSpecies})` },
        { id: 'unlocked', label: `Scoperte (${unlockedCount})` },
        { id: 'locked', label: `Nascoste (${Math.max(0, totalSpecies - unlockedCount)})` },
    ];

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] pb-28">
            {/* Header Sticky con Barra Avanzamento */}
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3.5">
                <div className="max-w-md mx-auto space-y-3">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E6F46]">
                                Archivio Naturalistico
                            </span>
                            <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                                Eco-Dex Territoriale
                            </h1>
                        </div>

                        <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-xs font-extrabold px-3 py-1.5 rounded-full">
                            <BookOpen className="w-4 h-4" />
                            <span>
                                {unlockedCount}/{totalSpecies}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <div className="w-full h-2 bg-[#E2DDD2] rounded-full overflow-hidden">
                            <div
                                className="h-full bg-linear-to-r from-[#1E6F46] to-[#D97706] rounded-full transition-all duration-500"
                                style={{ width: `${completionPct}%` }}
                            />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-bold text-[#5C6B63]">
                            <span>Completamento catalogo: {completionPct}%</span>
                            <span>Mancano {Math.max(0, totalSpecies - unlockedCount)} reperti</span>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
                {!isLoggedIn && (
                    <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3.5 flex items-center justify-between gap-3">
                        <p className="text-xs text-[#5C6B63]">
                            Accedi per salvare le specie catalogate nel tuo taccuino personale.
                        </p>
                        <Link
                            href="/login"
                            className="bg-[#1E6F46] text-white text-xs font-bold px-3 py-2 rounded-xl shrink-0"
                        >
                            Accedi
                        </Link>
                    </div>
                )}

                {/* Ricerca e Filtri */}
                <section className="space-y-2.5">
                    <div className="relative">
                        <Search className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cerca per numero (#001), categoria o nome..."
                            className="w-full bg-white border border-[#E2DDD2] focus:border-[#1E6F46] rounded-2xl pl-10 pr-9 py-2.5 text-xs font-medium text-[#17261E] focus:outline-none shadow-2xs"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C6B63] hover:text-[#17261E] cursor-pointer"
                                aria-label="Cancella ricerca"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 bg-[#F3EFE6] p-1 rounded-2xl border border-[#E2DDD2]">
                        {statusTabs.map((tab, idx) => (
                            <button
                                key={`tab-${tab.id}-${idx}`}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${statusFilter === tab.id
                                        ? 'bg-white text-[#1E6F46] shadow-2xs'
                                        : 'text-[#5C6B63] hover:text-[#17261E]'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {categories.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5C6B63] uppercase shrink-0 mr-1">
                                <Filter className="w-3 h-3" />
                            </span>
                            {categories.map((cat, idx) => (
                                <button
                                    key={`cat-filter-${idx}`}
                                    type="button"
                                    onClick={() => setCategoryFilter(cat)}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap transition cursor-pointer ${categoryFilter === cat
                                            ? 'bg-[#1E6F46] text-white border-[#1E6F46]'
                                            : 'bg-white text-[#5C6B63] border-[#E2DDD2] hover:border-[#1E6F46]/50'
                                        }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                {/* Griglia Reperti Eco-Dex */}
                {filteredSpecies.length > 0 ? (
                    <section className="grid grid-cols-2 gap-2.5">
                        {filteredSpecies.map((species, index) => {
                            const discovery = discoveriesMap[species.species_id];
                            const isUnlocked = Boolean(discovery);
                            const rarityStyle = getRarityStyle(species.rarity);
                            const speciesXp = getSpeciesXp(species);

                            return (
                                <button
                                    key={`dex-card-${index}`}
                                    type="button"
                                    onClick={() => setSelectedSpecies(species)}
                                    className={`text-left rounded-2xl p-3 border transition flex flex-col justify-between cursor-pointer ${isUnlocked
                                            ? `bg-white ${rarityStyle.border} shadow-[0_4px_14px_rgba(23,38,30,0.05)] hover:border-[#1E6F46]`
                                            : 'bg-[#F3EFE6]/70 border-[#E2DDD2] hover:border-[#5C6B63]/40'
                                        }`}
                                >
                                    {/* Riga superiore: Numero + Badge stato */}
                                    <div className="flex items-center justify-between gap-1">
                                        <span
                                            className={`text-[10px] font-black tracking-wide ${isUnlocked ? 'text-[#1E6F46]' : 'text-[#5C6B63]'
                                                }`}
                                        >
                                            #{String(species.dex_number).padStart(3, '0')}
                                        </span>

                                        {isUnlocked ? (
                                            <span className="bg-[#E6F4EC] text-[#1E6F46] text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                                                x{discovery.times_found}
                                            </span>
                                        ) : (
                                            <span className="text-[9px] font-bold uppercase text-[#5C6B63]/80">
                                                Da scoprire
                                            </span>
                                        )}
                                    </div>

                                    {/* Immagine / Sagoma del rifiuto */}
                                    <div className="my-2.5 flex justify-center">
                                        <SpeciesArtwork species={species} unlocked={isUnlocked} size="card" />
                                    </div>

                                    {/* Titolo & Categoria */}
                                    <div className="mb-2 text-center">
                                        <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#5C6B63]">
                                            {species.category}
                                        </div>
                                        <h2
                                            className={`text-xs font-extrabold leading-snug mt-0.5 line-clamp-2 ${isUnlocked ? 'text-[#17261E]' : 'text-[#5C6B63]/85'
                                                }`}
                                        >
                                            {isUnlocked ? species.name : 'Reperto non catalogato'}
                                        </h2>
                                    </div>

                                    {/* Footer card: Rarità + XP */}
                                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[#E2DDD2]/70">
                                        <span
                                            className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md border ${isUnlocked
                                                    ? rarityStyle.badge
                                                    : 'bg-white/60 text-[#5C6B63] border-[#E2DDD2]'
                                                }`}
                                        >
                                            {species.rarity}
                                        </span>

                                        <span className="text-[10px] font-extrabold text-[#D97706]">
                                            +{speciesXp} XP
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </section>
                ) : (
                    <div className="bg-white border border-dashed border-[#E2DDD2] rounded-3xl p-6 text-center space-y-2">
                        <p className="text-xs font-bold text-[#17261E]">Nessun reperto trovato</p>
                        <p className="text-[11px] text-[#5C6B63]">
                            Prova a cambiare i filtri selezionati o a cercare un altro numero di catalogo.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                                setCategoryFilter('Tutte');
                            }}
                            className="mt-1 inline-flex items-center gap-1.5 bg-[#F3EFE6] text-[#17261E] text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                        >
                            Reimposta filtri
                        </button>
                    </div>
                )}
            </main>

            {/* Modale Scheda Dettaglio Specie */}
            {selectedSpecies && (
                <div
                    className="fixed inset-0 z-1000 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
                    onClick={() => setSelectedSpecies(null)}
                >
                    <div
                        className="max-w-md w-full bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-5 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Intestazione Scheda con Artwork */}
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5 min-w-0">
                                <SpeciesArtwork
                                    species={selectedSpecies}
                                    unlocked={isSelectedUnlocked}
                                    size="modal"
                                />

                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="inline-flex items-center gap-1 bg-[#E6F4EC] text-[#1E6F46] text-[10px] font-black px-2.5 py-0.5 rounded-full">
                                            <Hash className="w-3 h-3" />
                                            {String(selectedSpecies.dex_number).padStart(3, '0')}
                                        </span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C6B63]">
                                            {selectedSpecies.category}
                                        </span>
                                    </div>

                                    <h3 className="text-lg font-extrabold text-[#17261E] mt-1.5 leading-tight">
                                        {isSelectedUnlocked ? selectedSpecies.name : 'Reperto Misterioso'}
                                    </h3>

                                    {selectedSpecies.triggers_raid && (
                                        <span className="mt-1 inline-flex items-center gap-1 bg-[#FEE2E2] text-[#D93848] text-[9.5px] font-extrabold px-2 py-0.5 rounded-md">
                                            <ShieldAlert className="w-3 h-3" />
                                            Attiva Clean Raid
                                        </span>
                                    )}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedSpecies(null)}
                                className="w-8 h-8 rounded-full bg-[#F3EFE6] text-[#5C6B63] hover:text-[#17261E] flex items-center justify-center cursor-pointer shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Metriche principali */}
                        <div className="grid grid-cols-3 gap-2">
                            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-2.5 text-center flex flex-col justify-center">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Rarità</div>
                                <div className="text-xs font-extrabold text-[#17261E] mt-0.5">
                                    {selectedSpecies.rarity}
                                </div>
                            </div>

                            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-2.5 text-center flex flex-col justify-center">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Ricompensa</div>
                                <div className="text-xs font-extrabold text-[#D97706] mt-0.5">
                                    +{getSpeciesXp(selectedSpecies)} XP
                                </div>
                            </div>

                            <div className="bg-white border border-[#E2DDD2] rounded-2xl p-2.5 text-center flex flex-col justify-center">
                                <div className="text-[10px] font-bold text-[#5C6B63] uppercase">Impatto</div>
                                <div className="text-xs font-extrabold text-[#D93848] mt-0.5">
                                    Liv. {selectedHazardLevel}/5
                                </div>
                                <div className="text-[9.5px] font-semibold text-[#5C6B63]">
                                    {getHazardLabel(selectedHazardLevel)}
                                </div>
                            </div>
                        </div>

                        {/* Descrizione / Indizio nativo dal DB */}
                        {isSelectedUnlocked ? (
                            <>
                                <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3.5 space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1E6F46]">
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Scheda Naturalistica</span>
                                    </div>
                                    <p className="text-xs text-[#5C6B63] leading-relaxed">
                                        {selectedSpecies.description}
                                    </p>
                                </div>

                                {selectedDiscovery && (
                                    <div className="bg-[#E6F4EC] border border-[#1E6F46]/25 rounded-2xl p-3 flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2 text-[#1E6F46] font-bold">
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                            <span>
                                                Catalogato <strong>{selectedDiscovery.times_found}</strong>{' '}
                                                {selectedDiscovery.times_found === 1 ? 'volta' : 'volte'}
                                            </span>
                                        </div>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E6F46]">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {new Date(selectedDiscovery.first_found_at).toLocaleDateString('it-IT')}
                                        </span>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl p-4 space-y-2 text-center">
                                <div className="w-10 h-10 rounded-full bg-white text-[#5C6B63] flex items-center justify-center mx-auto">
                                    <AlertTriangle className="w-5 h-5 text-[#D97706]" />
                                </div>
                                <p className="text-xs font-bold text-[#17261E]">
                                    Indizio di Ricognizione
                                </p>
                                <p className="text-[11px] text-[#5C6B63] leading-relaxed">
                                    {selectedSpecies.hint ||
                                        `Appartiene alla categoria ${selectedSpecies.category} (rarità ${selectedSpecies.rarity}).`}
                                </p>
                                <p className="text-[10.5px] font-semibold text-[#1E6F46]">
                                    Scansiona sul territorio per sbloccare la scheda e ottenere +100 XP bonus!
                                </p>
                            </div>
                        )}

                        {/* Azione Rapida */}
                        <Link
                            href="/scan"
                            className="w-full bg-[#1E6F46] hover:bg-[#175736] text-white font-bold text-xs py-3 rounded-2xl flex items-center justify-center gap-2 transition"
                        >
                            <Camera className="w-4 h-4" />
                            <span>
                                {isSelectedUnlocked ? 'Cataloga un nuovo esemplare' : 'Scansiona per sbloccare'}
                            </span>
                        </Link>
                    </div>
                </div>
            )}

            <BottomNav unlockedCount={unlockedCount} totalSpecies={totalSpecies} />
        </div>
    );
}