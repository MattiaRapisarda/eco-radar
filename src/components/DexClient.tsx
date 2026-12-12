'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CodexSpecies, UserDexEntry } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import {
    BookOpen,
    Compass,
    Lock,
    Search,
    Sparkles,
    X,
    ShieldAlert,
    Calendar,
    Hash,
    Filter,
} from 'lucide-react';

const RARITY_STYLES: Record<string, { badge: string; border: string }> = {
    Comune: {
        badge: 'bg-[#F3EFE6] text-[#5C6B63] border-[#E2DDD2]',
        border: 'border-[#E2DDD2]',
    },
    'Non Comune': {
        badge: 'bg-[#E6F4EC] text-[#1E6F46] border-[#1E6F46]/30',
        border: 'border-[#1E6F46]/35',
    },
    Raro: {
        badge: 'bg-[#E0F2FE] text-[#0369A1] border-[#0284C7]/30',
        border: 'border-[#0284C7]/40',
    },
    Epico: {
        badge: 'bg-[#F3E8FF] text-[#7E22CE] border-[#9333EA]/30',
        border: 'border-[#9333EA]/40',
    },
    Leggendario: {
        badge: 'bg-[#FEF3C7] text-[#B45309] border-[#F59E0B]/40',
        border: 'border-[#F59E0B]/50',
    },
};

type DiscoveryFilter = 'all' | 'unlocked' | 'locked';

export default function DexClient() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [speciesList, setSpeciesList] = useState<CodexSpecies[]>([]);
    const [dexMap, setDexMap] = useState<Record<string, UserDexEntry>>({});
    const [selectedCategory, setSelectedCategory] = useState<string>('Tutte');
    const [statusFilter, setStatusFilter] = useState<DiscoveryFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedSpecies, setSelectedSpecies] = useState<CodexSpecies | null>(null);

    useEffect(() => {
        async function loadDexData() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                const [spRes, dexRes] = await Promise.all([
                    supabase
                        .from('codex_species')
                        .select('*')
                        .order('dex_number', { ascending: true }),
                    user
                        ? supabase
                            .from('user_dex')
                            .select(
                                'user_id, species_id, found_count, last_photo_url, first_found_at, last_found_at'
                            )
                            .eq('user_id', user.id)
                        : Promise.resolve({ data: [] }),
                ]);

                if (spRes.data) {
                    setSpeciesList(spRes.data as CodexSpecies[]);
                }

                if (dexRes.data) {
                    const entries = dexRes.data as UserDexEntry[];
                    const map: Record<string, UserDexEntry> = {};
                    for (const entry of entries) {
                        map[String(entry.species_id).trim()] = entry;
                    }
                    setDexMap(map);
                }
            } finally {
                setLoading(false);
            }
        }

        loadDexData();
    }, [supabase]);

    const categories = useMemo(() => {
        const unique = Array.from(new Set(speciesList.map((s) => s.category)));
        return ['Tutte', ...unique];
    }, [speciesList]);

    const unlockedCount = useMemo(() => {
        return speciesList.filter((sp) => Boolean(dexMap[String(sp.species_id).trim()])).length;
    }, [speciesList, dexMap]);

    const totalCount = speciesList.length || 100;
    const lockedCount = Math.max(0, totalCount - unlockedCount);
    const completionPct = Math.round((unlockedCount / totalCount) * 100);

    const filteredSpecies = useMemo(() => {
        return speciesList.filter((sp) => {
            const isUnlocked = Boolean(dexMap[String(sp.species_id).trim()]);
            if (statusFilter === 'unlocked' && !isUnlocked) return false;
            if (statusFilter === 'locked' && isUnlocked) return false;
            if (selectedCategory !== 'Tutte' && sp.category !== selectedCategory) return false;
            if (searchQuery.trim() !== '') {
                const q = searchQuery.toLowerCase().replace('#', '');
                const matchName = sp.name.toLowerCase().includes(q);
                const matchNum = String(sp.dex_number).padStart(3, '0').includes(q);
                const matchCat = sp.category.toLowerCase().includes(q);
                if (!matchName && !matchNum && !matchCat) return false;
            }
            return true;
        });
    }, [speciesList, dexMap, statusFilter, selectedCategory, searchQuery]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                <p className="text-xs font-semibold text-[#5C6B63]">Apertura Eco-Dex...</p>
            </div>
        );
    }

    const selectedEntry = selectedSpecies
        ? dexMap[String(selectedSpecies.species_id).trim()]
        : undefined;

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] pb-28">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3.5">
                <div className="max-w-2xl mx-auto space-y-2.5">
                    <div className="flex items-center justify-between">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E6F46]">
                                Archivio Naturalistico
                            </span>
                            <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                                Eco-Dex Territoriale
                            </h1>
                        </div>

                        <div className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/25 text-[#1E6F46] text-xs font-extrabold px-3.5 py-1.5 rounded-full">
                            <BookOpen className="w-4 h-4" />
                            <span>
                                {unlockedCount}/{totalCount}
                            </span>
                        </div>
                    </div>

                    <div className="w-full h-2 bg-[#E2DDD2] rounded-full overflow-hidden">
                        <div
                            className="h-full bg-[#1E6F46] rounded-full transition-all duration-300"
                            style={{ width: `${completionPct}%` }}
                        />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C6B63]">
                        <span>Completamento catalogo: {completionPct}%</span>
                        <span>Mancano {lockedCount} reperti</span>
                    </div>
                </div>
            </header>

            <main className="max-w-2xl mx-auto px-4 pt-4 space-y-3.5">
                {/* Barra di ricerca */}
                <div className="relative">
                    <Search className="w-4 h-4 text-[#5C6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cerca per numero (#001), categoria o nome..."
                        className="w-full bg-white border border-[#E2DDD2] rounded-2xl pl-10 pr-3 py-2.5 text-xs font-semibold text-[#17261E] placeholder:text-[#5C6B63]/70 focus:outline-none focus:border-[#1E6F46]"
                    />
                </div>

                {/* Segment Control: Tutte / Scoperte / Nascoste */}
                <div className="grid grid-cols-3 bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl p-1 gap-1">
                    <button
                        type="button"
                        onClick={() => setStatusFilter('all')}
                        className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${statusFilter === 'all'
                                ? 'bg-white text-[#17261E] shadow-2xs'
                                : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        Tutte ({totalCount})
                    </button>

                    <button
                        type="button"
                        onClick={() => setStatusFilter('unlocked')}
                        className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${statusFilter === 'unlocked'
                                ? 'bg-white text-[#1E6F46] shadow-2xs'
                                : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        Scoperte ({unlockedCount})
                    </button>

                    <button
                        type="button"
                        onClick={() => setStatusFilter('locked')}
                        className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${statusFilter === 'locked'
                                ? 'bg-white text-[#17261E] shadow-2xs'
                                : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        Nascoste ({lockedCount})
                    </button>
                </div>

                {/* Filtro Categorie */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    <Filter className="w-3.5 h-3.5 text-[#5C6B63] shrink-0 mr-1" />
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap transition cursor-pointer ${selectedCategory === cat
                                    ? 'bg-[#1E6F46] text-white border-[#1E6F46]'
                                    : 'bg-white text-[#5C6B63] border-[#E2DDD2] hover:text-[#17261E]'
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {/* Griglia Specie o Stato Vuoto */}
                {filteredSpecies.length === 0 ? (
                    <div className="bg-white border border-dashed border-[#E2DDD2] rounded-3xl p-8 text-center space-y-3">
                        <h3 className="text-sm font-extrabold text-[#17261E]">
                            Nessun reperto trovato
                        </h3>
                        <p className="text-xs text-[#5C6B63] max-w-xs mx-auto leading-relaxed">
                            Prova a cambiare i filtri selezionati o a cercare un altro numero di catalogo.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setStatusFilter('all');
                                setSelectedCategory('Tutte');
                                setSearchQuery('');
                            }}
                            className="bg-[#F3EFE6] hover:bg-[#E2DDD2] text-[#17261E] text-xs font-extrabold px-4 py-2.5 rounded-2xl transition cursor-pointer"
                        >
                            Reimposta filtri
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {filteredSpecies.map((sp) => {
                            const discovery = dexMap[String(sp.species_id).trim()];
                            const isUnlocked = Boolean(discovery);
                            const rarityStyle = RARITY_STYLES[sp.rarity] ?? RARITY_STYLES.Comune;

                            return (
                                <button
                                    key={sp.species_id}
                                    type="button"
                                    onClick={() => setSelectedSpecies(sp)}
                                    className={`text-left rounded-3xl p-3.5 border transition flex flex-col justify-between gap-2.5 cursor-pointer ${isUnlocked
                                            ? `bg-white ${rarityStyle.border} shadow-2xs hover:shadow-md`
                                            : 'bg-[#F3EFE6]/75 border-[#E2DDD2] opacity-80 hover:opacity-100'
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-[10px] font-black text-[#5C6B63]">
                                            #{String(sp.dex_number).padStart(3, '0')}
                                        </span>

                                        {isUnlocked ? (
                                            <span className="inline-flex items-center gap-0.5 bg-[#E6F4EC] text-[#1E6F46] text-[10px] font-black px-2 py-0.5 rounded-full">
                                                x{discovery.found_count}
                                            </span>
                                        ) : (
                                            <Lock className="w-3.5 h-3.5 text-[#5C6B63]" />
                                        )}
                                    </div>

                                    {isUnlocked && discovery.last_photo_url ? (
                                        <div className="w-full aspect-4/3 rounded-2xl overflow-hidden border border-[#E2DDD2] bg-[#FAF8F3]">
                                            <img
                                                src={discovery.last_photo_url}
                                                alt={sp.name}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    ) : (
                                        <div className="w-full aspect-4/3 rounded-2xl bg-[#E2DDD2]/50 flex items-center justify-center">
                                            {isUnlocked ? (
                                                <Sparkles className="w-6 h-6 text-[#1E6F46]" />
                                            ) : (
                                                <Lock className="w-5 h-5 text-[#5C6B63]/60" />
                                            )}
                                        </div>
                                    )}

                                    <div className="space-y-1">
                                        <h2 className="text-xs font-extrabold text-[#17261E] line-clamp-2 leading-snug">
                                            {isUnlocked ? sp.name : 'Reperto Sconosciuto'}
                                        </h2>
                                        <span
                                            className={`inline-block text-[9.5px] font-extrabold px-2 py-0.5 rounded-full border ${rarityStyle.badge}`}
                                        >
                                            {sp.rarity}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* Modale Dettaglio Specie */}
            {selectedSpecies && (
                <div
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
                    onClick={() => setSelectedSpecies(null)}
                >
                    <div
                        className="bg-white border border-[#E2DDD2] rounded-3xl max-w-md w-full p-5 space-y-4 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#1E6F46]">
                                    #{String(selectedSpecies.dex_number).padStart(3, '0')} •{' '}
                                    {selectedSpecies.category}
                                </span>
                                <h3 className="text-lg font-extrabold text-[#17261E] mt-0.5">
                                    {selectedEntry ? selectedSpecies.name : 'Reperto non ancora sbloccato'}
                                </h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedSpecies(null)}
                                className="p-2 rounded-full bg-[#F3EFE6] text-[#17261E] hover:bg-[#E2DDD2] cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {selectedEntry ? (
                            <>
                                {selectedEntry.last_photo_url && (
                                    <div className="rounded-2xl overflow-hidden border border-[#E2DDD2] aspect-16/10">
                                        <img
                                            src={selectedEntry.last_photo_url}
                                            alt={selectedSpecies.name}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}

                                <p className="text-xs text-[#5C6B63] leading-relaxed">
                                    {selectedSpecies.description}
                                </p>

                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-2.5">
                                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase inline-flex items-center gap-1">
                                            <Hash className="w-3 h-3" />
                                            Trovati
                                        </div>
                                        <div className="text-sm font-black text-[#1E6F46] mt-0.5">
                                            {selectedEntry.found_count}
                                        </div>
                                    </div>

                                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-2.5">
                                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase inline-flex items-center gap-1">
                                            <ShieldAlert className="w-3 h-3" />
                                            Impatto
                                        </div>
                                        <div className="text-sm font-black text-[#D97706] mt-0.5">
                                            {selectedSpecies.hazard_level ?? 3}/5
                                        </div>
                                    </div>

                                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-2.5">
                                        <div className="text-[10px] font-bold text-[#5C6B63] uppercase inline-flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            Scoperto
                                        </div>
                                        <div className="text-[11px] font-extrabold text-[#17261E] mt-1">
                                            {new Date(selectedEntry.first_found_at).toLocaleDateString('it-IT')}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-4 space-y-2">
                                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#17261E]">
                                    <Lock className="w-4 h-4 text-[#5C6B63]" />
                                    <span>Indizio di Ricerca</span>
                                </div>
                                <p className="text-xs text-[#5C6B63] leading-relaxed">
                                    {selectedSpecies.hint}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <BottomNav unlockedCount={unlockedCount} totalSpecies={totalCount} />
        </div>
    );
}