'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { CleanRaid, TrashReport } from '@/types/database';
import { BottomNav } from '@/components/BottomNav';
import {
    AlertTriangle,
    Calendar,
    Camera,
    CheckCircle2,
    Clock,
    Compass,
    Flag,
    Loader2,
    LogIn,
    MapPin,
    Maximize2,
    Navigation,
    Plus,
    ShieldCheck,
    ShoppingBag,
    Sparkles,
    Trophy,
    Users,
    X,
    XCircle,
} from 'lucide-react';

const RaidLocationPicker = dynamic(
    () => import('@/components/RaidLocationPicker'),
    { ssr: false }
);

interface RaidParticipantRow {
    raid_id: string;
    user_id: string;
    xp_earned: number | null;
}

interface ExtendedCleanRaid extends CleanRaid {
    primary_report_id?: string | null;
    radius_meters?: number | null;
    linked_report_ids?: string[] | null;
}

function isRaidCompleted(status: string): boolean {
    const normalized = (status || '').toLowerCase();
    return ['completed', 'finished', 'done', 'svolto'].includes(normalized);
}

function isRaidApproved(status: string): boolean {
    const normalized = (status || '').toLowerCase();
    return ['approved', 'active'].includes(normalized);
}

function isRaidPending(status: string): boolean {
    return (status || '').toLowerCase() === 'pending_municipality';
}

function formatRadiusLabel(meters?: number | null): string {
    const m = meters ?? 150;
    return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;
}

export default function RaidsClient() {
    const supabase = createClient();
    const searchParams = useSearchParams();
    const summaryPhotoRef = useRef<HTMLInputElement | null>(null);

    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string>('user');
    const [unlockedCount, setUnlockedCount] = useState(0);
    const [totalSpeciesCount, setTotalSpeciesCount] = useState(101);

    const [raids, setRaids] = useState<ExtendedCleanRaid[]>([]);
    const [openReports, setOpenReports] = useState<TrashReport[]>([]);
    const [participants, setParticipants] = useState<RaidParticipantRow[]>([]);
    const [activeTab, setActiveTab] = useState<'approved' | 'pending' | 'completed'>('approved');
    const [busyRaidId, setBusyRaidId] = useState<string | null>(null);

    // Stato modale Creazione Proposta Raid (vincolato a una segnalazione esistente)
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [mapPickerOpen, setMapPickerOpen] = useState(false);
    const [selectedReport, setSelectedReport] = useState<TrashReport | null>(null);
    const [radiusMeters, setRadiusMeters] = useState<number>(200);
    const [linkedReportIds, setLinkedReportIds] = useState<string[]>([]);

    const [title, setTitle] = useState('');
    const [municipality, setMunicipality] = useState('');
    const [detectingMunicipality, setDetectingMunicipality] = useState(false);
    const [meetingPoint, setMeetingPoint] = useState('');
    const [description, setDescription] = useState('');
    const [eventDate, setEventDate] = useState('');
    const [creatingRaid, setCreatingRaid] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);

    // Stato modale Chiusura Raid
    const [closingRaid, setClosingRaid] = useState<ExtendedCleanRaid | null>(null);
    const [bagsCount, setBagsCount] = useState('5');
    const [summaryFile, setSummaryFile] = useState<File | null>(null);
    const [summaryPreview, setSummaryPreview] = useState<string | null>(null);
    const [submittingClose, setSubmittingClose] = useState(false);
    const [closeError, setCloseError] = useState<string | null>(null);

    const isMunicipalityAdmin = userRole === 'municipality' || userRole === 'admin';

    // Reverse geocoding automatico per ricavare il Comune dalle coordinate del rifiuto
    const detectMunicipalityFromCoords = useCallback(async (lat: number, lng: number) => {
        setDetectingMunicipality(true);
        try {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`,
                {
                    headers: {
                        'Accept-Language': 'it',
                    },
                }
            );

            if (!res.ok) return;
            const data = await res.json();
            const addr = data?.address ?? {};

            const detectedCity: string =
                addr.city ||
                addr.town ||
                addr.village ||
                addr.municipality ||
                addr.county ||
                '';

            if (detectedCity) {
                setMunicipality(detectedCity);
            }
        } catch {
            // Fallback manuale se offline
        } finally {
            setDetectingMunicipality(false);
        }
    }, []);

    useEffect(() => {
        async function loadRaidsData() {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                if (user) {
                    setUserId(user.id);

                    const [profRes, dexRes] = await Promise.all([
                        supabase.from('profiles').select('role').eq('id', user.id).single(),
                        supabase
                            .from('user_dex')
                            .select('*', { count: 'exact', head: true })
                            .eq('user_id', user.id),
                    ]);

                    if (profRes.data?.role) {
                        setUserRole(profRes.data.role);
                    }
                    setUnlockedCount(dexRes.count || 0);
                }

                const [raidsRes, partRes, spRes, repRes] = await Promise.all([
                    supabase
                        .from('clean_raids')
                        .select('*')
                        .order('created_at', { ascending: false }),
                    supabase.from('raid_participants').select('raid_id, user_id, xp_earned'),
                    supabase.from('codex_species').select('species_id'),
                    supabase
                        .from('trash_reports')
                        .select('*, codex_species(*)')
                        .eq('status', 'open')
                        .order('created_at', { ascending: false })
                        .limit(150),
                ]);

                const loadedReports = (repRes.data as TrashReport[] | null) ?? [];
                if (raidsRes.data) setRaids(raidsRes.data as ExtendedCleanRaid[]);
                if (partRes.data) setParticipants(partRes.data as RaidParticipantRow[]);
                if (spRes.data && spRes.data.length > 0) {
                    setTotalSpeciesCount(spRes.data.length);
                }
                setOpenReports(loadedReports);

                // Pre-selezione se arrivati da un pin della mappa (?reportId=...)
                const qReportId = searchParams.get('reportId');
                const qLat = searchParams.get('lat');
                const qLng = searchParams.get('lng');

                if (qReportId) {
                    const matchedReport = loadedReports.find((r) => r.id === qReportId);
                    if (matchedReport) {
                        setSelectedReport(matchedReport);
                        setLinkedReportIds([matchedReport.id]);
                        setCreateModalOpen(true);
                        detectMunicipalityFromCoords(matchedReport.lat, matchedReport.lng);
                    }
                } else if (qLat && qLng && loadedReports.length > 0) {
                    const pLat = parseFloat(qLat);
                    const pLng = parseFloat(qLng);
                    const nearReport = loadedReports.find(
                        (r) => Math.abs(r.lat - pLat) < 0.0005 && Math.abs(r.lng - pLng) < 0.0005
                    );
                    if (nearReport) {
                        setSelectedReport(nearReport);
                        setLinkedReportIds([nearReport.id]);
                        setCreateModalOpen(true);
                        detectMunicipalityFromCoords(nearReport.lat, nearReport.lng);
                    }
                }
            } finally {
                setLoading(false);
            }
        }

        loadRaidsData();
    }, [supabase, searchParams, detectMunicipalityFromCoords]);

    // Invio proposta di Raid -> vincolato a selectedReport
    const handleCreateRaid = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userId) return;

        setCreateError(null);

        if (!selectedReport) {
            setCreateError(
                'Devi selezionare almeno una segnalazione di rifiuti attiva come epicentro del raid.'
            );
            return;
        }

        if (!title.trim() || !municipality.trim()) {
            setCreateError('Inserisci il titolo del raid e il Comune.');
            return;
        }

        setCreatingRaid(true);
        try {
            const includedIds =
                linkedReportIds.length > 0 ? linkedReportIds : [selectedReport.id];

            const { data: created, error: insertError } = await supabase
                .from('clean_raids')
                .insert({
                    creator_id: userId,
                    primary_report_id: selectedReport.id,
                    linked_report_ids: includedIds,
                    radius_meters: radiusMeters,
                    municipality_name: municipality.trim(),
                    title: title.trim(),
                    description: description.trim() || null,
                    lat: selectedReport.lat,
                    lng: selectedReport.lng,
                    event_date: eventDate ? new Date(eventDate).toISOString() : null,
                    meeting_point: meetingPoint.trim() || null,
                    status: 'pending_municipality',
                    bags_collected: 0,
                })
                .select('*')
                .single();

            if (insertError || !created) {
                throw new Error(insertError?.message || 'Errore invio proposta Clean Raid.');
            }

            await supabase.from('raid_participants').insert({
                raid_id: created.id,
                user_id: userId,
                xp_earned: 0,
            });

            setRaids((prev) => [created as ExtendedCleanRaid, ...prev]);
            setParticipants((prev) => [
                ...prev,
                { raid_id: created.id, user_id: userId, xp_earned: 0 },
            ]);

            setTitle('');
            setMunicipality('');
            setMeetingPoint('');
            setDescription('');
            setEventDate('');
            setSelectedReport(null);
            setLinkedReportIds([]);
            setCreateModalOpen(false);
            setActiveTab('pending');
        } catch (err: unknown) {
            setCreateError(err instanceof Error ? err.message : 'Errore imprevisto.');
        } finally {
            setCreatingRaid(false);
        }
    };

    const handleMunicipalityDecision = async (
        raid: ExtendedCleanRaid,
        decision: 'approved' | 'rejected'
    ) => {
        if (!isMunicipalityAdmin) return;
        setBusyRaidId(raid.id);

        try {
            const { error } = await supabase
                .from('clean_raids')
                .update({ status: decision })
                .eq('id', raid.id);

            if (!error) {
                setRaids((prev) =>
                    prev.map((r) => (r.id === raid.id ? { ...r, status: decision } : r))
                );
                if (decision === 'approved') {
                    setActiveTab('approved');
                }
            }
        } finally {
            setBusyRaidId(null);
        }
    };

    const handleToggleJoin = async (raid: ExtendedCleanRaid) => {
        if (!userId || !isRaidApproved(raid.status)) return;
        setBusyRaidId(raid.id);

        const alreadyJoined = participants.some(
            (p) => p.raid_id === raid.id && p.user_id === userId
        );

        try {
            if (alreadyJoined) {
                const { error } = await supabase
                    .from('raid_participants')
                    .delete()
                    .eq('raid_id', raid.id)
                    .eq('user_id', userId);

                if (!error) {
                    setParticipants((prev) =>
                        prev.filter((p) => !(p.raid_id === raid.id && p.user_id === userId))
                    );
                }
            } else {
                const { error } = await supabase.from('raid_participants').insert({
                    raid_id: raid.id,
                    user_id: userId,
                    xp_earned: 0,
                });

                if (!error) {
                    setParticipants((prev) => [
                        ...prev,
                        { raid_id: raid.id, user_id: userId, xp_earned: 0 },
                    ]);
                }
            }
        } finally {
            setBusyRaidId(null);
        }
    };

    // Chiusura Raid: segna come svolto e bonifica anche le segnalazioni collegate nell'area
    const handleCompleteRaid = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!closingRaid || !userId) return;

        setSubmittingClose(true);
        setCloseError(null);

        try {
            let summaryPhotoUrl: string | null = closingRaid.summary_photo_url ?? null;

            if (summaryFile) {
                const filePath = `raids/${closingRaid.id}-${Date.now()}.jpg`;
                const { error: upErr } = await supabase.storage
                    .from('reports')
                    .upload(filePath, summaryFile, {
                        contentType: summaryFile.type || 'image/jpeg',
                        upsert: false,
                    });

                if (upErr) {
                    throw new Error(`Upload foto finale fallito: ${upErr.message}`);
                }

                const { data: urlData } = supabase.storage
                    .from('reports')
                    .getPublicUrl(filePath);
                summaryPhotoUrl = urlData.publicUrl;
            }

            const parsedBags = Math.max(0, parseInt(bagsCount, 10) || 0);

            const { error: rpcError } = await supabase.rpc('complete_clean_raid', {
                p_raid_id: closingRaid.id,
                p_bags_collected: parsedBags,
                p_summary_photo_url: summaryPhotoUrl,
            });

            if (rpcError) {
                throw new Error(rpcError.message || 'Errore durante la chiusura del raid.');
            }

            const idsToClean = new Set<string>([
                ...(closingRaid.linked_report_ids ?? []),
                ...(closingRaid.primary_report_id ? [closingRaid.primary_report_id] : []),
            ]);
            setOpenReports((prev) => prev.filter((r) => !idsToClean.has(r.id)));

            setParticipants((prev) =>
                prev.map((p) =>
                    p.raid_id === closingRaid.id
                        ? { ...p, xp_earned: p.user_id === closingRaid.creator_id ? 150 : 100 }
                        : p
                )
            );

            setRaids((prev) =>
                prev.map((r) =>
                    r.id === closingRaid.id
                        ? {
                            ...r,
                            status: 'completed',
                            bags_collected: parsedBags,
                            summary_photo_url: summaryPhotoUrl,
                        }
                        : r
                )
            );

            setClosingRaid(null);
            setSummaryFile(null);
            setSummaryPreview(null);
            setActiveTab('completed');
        } catch (err: unknown) {
            setCloseError(err instanceof Error ? err.message : 'Errore durante la chiusura del raid.');
        } finally {
            setSubmittingClose(false);
        }
    };

    const approvedRaids = useMemo(
        () => raids.filter((r) => isRaidApproved(r.status)),
        [raids]
    );

    const pendingRaids = useMemo(
        () => raids.filter((r) => isRaidPending(r.status) || r.status === 'rejected'),
        [raids]
    );

    const completedRaids = useMemo(
        () => raids.filter((r) => isRaidCompleted(r.status)),
        [raids]
    );

    const displayedRaids =
        activeTab === 'approved'
            ? approvedRaids
            : activeTab === 'pending'
                ? pendingRaids
                : completedRaids;

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                <p className="text-xs font-semibold text-[#5C6B63]">
                    Caricamento Clean Raids...
                </p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#17261E] pb-28">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E2DDD2] px-4 py-3.5">
                <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-[#D97706]">
                                Azioni Collettive
                            </span>
                            {isMunicipalityAdmin && (
                                <span className="inline-flex items-center gap-1 bg-[#E6F4EC] text-[#1E6F46] text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full">
                                    <ShieldCheck className="w-3 h-3" />
                                    Ente Validatore
                                </span>
                            )}
                        </div>
                        <h1 className="text-lg font-extrabold text-[#17261E] leading-tight">
                            Clean Raids Community
                        </h1>
                    </div>

                    {userId ? (
                        <button
                            type="button"
                            onClick={() => {
                                setCreateError(null);
                                setCreateModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 bg-[#1E6F46] hover:bg-[#175736] text-white text-xs font-extrabold px-3.5 py-2 rounded-2xl shadow-2xs transition cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Proponi Raid</span>
                        </button>
                    ) : (
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 bg-[#1E6F46] text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                        >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>Accedi</span>
                        </Link>
                    )}
                </div>
            </header>

            <main className="max-w-xl mx-auto px-4 pt-4 space-y-4">
                {/* Segment Control a 3 schede */}
                <div className="grid grid-cols-3 bg-[#F3EFE6] border border-[#E2DDD2] rounded-2xl p-1 gap-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('approved')}
                        className={`py-2.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${activeTab === 'approved'
                            ? 'bg-white text-[#1E6F46] shadow-2xs'
                            : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        Validati ({approvedRaids.length})
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('pending')}
                        className={`py-2.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${activeTab === 'pending'
                            ? 'bg-white text-[#B45309] shadow-2xs'
                            : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        {isMunicipalityAdmin ? 'Da Validare' : 'In Attesa'} ({pendingRaids.length})
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('completed')}
                        className={`py-2.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${activeTab === 'completed'
                            ? 'bg-white text-[#14532D] shadow-2xs'
                            : 'text-[#5C6B63] hover:text-[#17261E]'
                            }`}
                    >
                        Svolti ({completedRaids.length})
                    </button>
                </div>

                {/* Lista Clean Raids */}
                {displayedRaids.length === 0 ? (
                    <div className="bg-white border border-dashed border-[#E2DDD2] rounded-3xl p-8 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mx-auto">
                            <Flag className="w-6 h-6" />
                        </div>
                        <h2 className="text-sm font-extrabold text-[#17261E]">
                            {activeTab === 'approved'
                                ? 'Nessun Clean Raid validato in programma'
                                : activeTab === 'pending'
                                    ? 'Nessuna proposta in attesa di validazione comunale'
                                    : 'Nessun Clean Raid ancora concluso'}
                        </h2>
                        <p className="text-xs text-[#5C6B63] max-w-xs mx-auto leading-relaxed">
                            Ogni raid parte da almeno una segnalazione attiva sul territorio e viene
                            validato dal Comune prima dell&apos;apertura delle iscrizioni.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3.5">
                        {displayedRaids.map((raid) => {
                            const completed = isRaidCompleted(raid.status);
                            const approved = isRaidApproved(raid.status);
                            const rejected = raid.status === 'rejected';
                            const raidParticipants = participants.filter((p) => p.raid_id === raid.id);
                            const userParticipation = userId
                                ? raidParticipants.find((p) => p.user_id === userId)
                                : undefined;
                            const isJoined = Boolean(userParticipation);
                            const isCreator = Boolean(userId && raid.creator_id === userId);
                            const linkedCount = raid.linked_report_ids?.length || 1;

                            return (
                                <article
                                    key={raid.id}
                                    className="bg-white border border-[#E2DDD2] rounded-3xl p-4 shadow-2xs space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="space-y-1">
                                            {completed ? (
                                                <span className="inline-flex items-center gap-1 bg-[#E6F4EC] text-[#1E6F46] border border-[#1E6F46]/30 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                                                    <Trophy className="w-3 h-3" />
                                                    Raid Svolto
                                                </span>
                                            ) : approved ? (
                                                <span className="inline-flex items-center gap-1 bg-[#E6F4EC] text-[#1E6F46] border border-[#1E6F46]/30 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                                                    <ShieldCheck className="w-3 h-3" />
                                                    Validato dal Comune • Iscrizioni Aperte
                                                </span>
                                            ) : rejected ? (
                                                <span className="inline-flex items-center gap-1 bg-[#FEE2E2] text-[#D93848] border border-[#D93848]/30 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                                                    <XCircle className="w-3 h-3" />
                                                    Proposta Non Approvata
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]/40 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                                                    <Clock className="w-3 h-3" />
                                                    In Attesa di Validazione Comune
                                                </span>
                                            )}

                                            <h2 className="text-base font-extrabold text-[#17261E] leading-snug">
                                                {raid.title}
                                            </h2>
                                            <p className="text-[11px] font-bold text-[#5C6B63]">
                                                Comune di {raid.municipality_name}
                                            </p>
                                        </div>

                                        <div className="inline-flex items-center gap-1 bg-[#F3EFE6] border border-[#E2DDD2] text-[#17261E] text-xs font-extrabold px-2.5 py-1 rounded-xl shrink-0">
                                            <Users className="w-3.5 h-3.5 text-[#1E6F46]" />
                                            <span>{raidParticipants.length}</span>
                                        </div>
                                    </div>

                                    {raid.summary_photo_url && (
                                        <div className="rounded-2xl overflow-hidden border border-[#E2DDD2] aspect-16/9 max-h-44">
                                            <img
                                                src={raid.summary_photo_url}
                                                alt={raid.title}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    )}

                                    {raid.description && (
                                        <p className="text-xs text-[#5C6B63] leading-relaxed whitespace-pre-line">
                                            {raid.description}
                                        </p>
                                    )}

                                    <div className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-2xl p-3 text-xs text-[#5C6B63] space-y-1.5">
                                        <div className="flex items-center gap-2 font-semibold text-[#17261E]">
                                            <Maximize2 className="w-4 h-4 text-[#1E6F46] shrink-0" />
                                            <span>
                                                Area operativa: raggio {formatRadiusLabel(raid.radius_meters)} (
                                                {linkedCount} {linkedCount === 1 ? 'segnalazione' : 'segnalazioni'})
                                            </span>
                                        </div>

                                        {raid.event_date && (
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-[#1E6F46] shrink-0" />
                                                <span>
                                                    {new Date(raid.event_date).toLocaleString('it-IT', {
                                                        dateStyle: 'medium',
                                                        timeStyle: 'short',
                                                    })}
                                                </span>
                                            </div>
                                        )}

                                        {raid.meeting_point && (
                                            <div className="flex items-center gap-2">
                                                <MapPin className="w-4 h-4 text-[#0284C7] shrink-0" />
                                                <span>Ritrovo: {raid.meeting_point}</span>
                                            </div>
                                        )}

                                        {completed && typeof raid.bags_collected === 'number' && (
                                            <div className="flex items-center gap-2 font-extrabold text-[#1E6F46]">
                                                <ShoppingBag className="w-4 h-4 shrink-0" />
                                                <span>Sacchi raccolti: {raid.bags_collected}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Stato sblocco riconoscimenti (solo dopo chiusura confermata) */}
                                    {approved && isJoined && (
                                        <div className="bg-[#FEF3C7]/65 border border-[#F59E0B]/35 rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] font-semibold text-[#78350F]">
                                            <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                            <span>
                                                Iscrizione confermata: il riconoscimento (+
                                                {isCreator ? 150 : 100} XP e badge Raid) si sbloccherà alla
                                                chiusura dell&apos;evento.
                                            </span>
                                        </div>
                                    )}

                                    {completed && isJoined && (
                                        <div className="bg-[#E6F4EC] border border-[#1E6F46]/30 rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] font-extrabold text-[#1E6F46]">
                                            <Trophy className="w-3.5 h-3.5 shrink-0" />
                                            <span>
                                                Partecipazione verificata e sbloccata (+
                                                {userParticipation?.xp_earned && userParticipation.xp_earned > 0
                                                    ? userParticipation.xp_earned
                                                    : isCreator
                                                        ? 150
                                                        : 100}{' '}
                                                XP)
                                            </span>
                                        </div>
                                    )}

                                    {/* Controlli Validazione Amministrazione */}
                                    {isRaidPending(raid.status) && isMunicipalityAdmin && (
                                        <div className="bg-[#FAF8F3] border border-[#1E6F46]/30 rounded-2xl p-3 space-y-2">
                                            <p className="text-[11px] font-bold text-[#17261E]">
                                                Pannello Amministrazione Comunale:
                                            </p>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    disabled={busyRaidId === raid.id}
                                                    onClick={() => handleMunicipalityDecision(raid, 'approved')}
                                                    className="bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    <CheckCircle2 className="w-4 h-4" />
                                                    <span>Approva Raid</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    disabled={busyRaidId === raid.id}
                                                    onClick={() => handleMunicipalityDecision(raid, 'rejected')}
                                                    className="bg-white hover:bg-[#FEE2E2] text-[#D93848] border border-[#D93848]/35 font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    <XCircle className="w-4 h-4" />
                                                    <span>Rifiuta</span>
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Azioni Esploratori */}
                                    <div className="flex items-center gap-2 pt-0.5">
                                        <a
                                            href={`https://www.google.com/maps/dir/?api=1&destination=${raid.lat},${raid.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="bg-[#F3EFE6] hover:bg-[#E2DDD2] text-[#17261E] font-bold text-xs px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition"
                                        >
                                            <Navigation className="w-3.5 h-3.5 text-[#0284C7]" />
                                            <span>Mappa</span>
                                        </a>

                                        {approved && userId && (
                                            <button
                                                type="button"
                                                disabled={busyRaidId === raid.id}
                                                onClick={() => handleToggleJoin(raid)}
                                                className={`flex-1 font-extrabold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer ${isJoined
                                                    ? 'bg-[#E6F4EC] text-[#1E6F46] border border-[#1E6F46]/35'
                                                    : 'bg-[#D97706] hover:bg-[#B45309] text-white'
                                                    }`}
                                            >
                                                <CheckCircle2 className="w-4 h-4" />
                                                <span>
                                                    {isJoined ? 'Iscritto • Annulla' : 'Partecipa al Raid'}
                                                </span>
                                            </button>
                                        )}

                                        {approved && isCreator && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setClosingRaid(raid);
                                                    setBagsCount('5');
                                                    setSummaryFile(null);
                                                    setSummaryPreview(null);
                                                    setCloseError(null);
                                                }}
                                                className="bg-[#1E6F46] hover:bg-[#175736] text-white font-extrabold text-xs py-2.5 px-3.5 rounded-xl flex items-center gap-1 transition cursor-pointer"
                                            >
                                                <Trophy className="w-3.5 h-3.5" />
                                                <span>Concludi</span>
                                            </button>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* Modale Proponi Nuovo Clean Raid */}
            {createModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
                    onClick={() => setCreateModalOpen(false)}
                >
                    <form
                        onSubmit={handleCreateRaid}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl max-w-md w-full p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto"
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706]">
                                    Proposta all&apos;Amministrazione
                                </span>
                                <h3 className="text-base font-extrabold text-[#17261E]">
                                    Proponi un Clean Raid
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateModalOpen(false)}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {openReports.length === 0 ? (
                            <div className="bg-[#FEE2E2] border border-[#D93848]/30 rounded-2xl p-4 text-center space-y-2.5">
                                <AlertTriangle className="w-6 h-6 text-[#D93848] mx-auto" />
                                <p className="text-xs font-extrabold text-[#17261E]">
                                    Nessuna segnalazione di rifiuti attiva
                                </p>
                                <p className="text-[11px] text-[#5C6B63]">
                                    Per proporre un Clean Raid è obbligatorio partire da almeno una
                                    segnalazione già registrata sulla mappa.
                                </p>
                                <Link
                                    href="/scan"
                                    className="inline-flex items-center gap-1.5 bg-[#1E6F46] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl"
                                >
                                    <Camera className="w-4 h-4" />
                                    <span>Segnala prima un rifiuto</span>
                                </Link>
                            </div>
                        ) : (
                            <>
                                <div className="bg-[#FEF3C7]/70 border border-[#F59E0B]/40 rounded-2xl p-2.5 text-[11px] text-[#78350F] font-semibold">
                                    La proposta verrà inviata al Comune indicato per la validazione
                                    logistica e il ritiro dei sacchi prima di essere pubblicata sulla mappa.
                                </div>

                                <div className="space-y-3">
                                    {/* Selezione obbligatoria rifiuto + area vasta */}
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-[11px] font-bold text-[#17261E]">
                                                Segnalazione Epicentro & Area Vasta *
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setMapPickerOpen(true)}
                                                className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#1E6F46] hover:underline cursor-pointer"
                                            >
                                                <span>
                                                    {selectedReport ? 'Cambia area su mappa' : 'Seleziona dalla mappa'}
                                                </span>
                                            </button>
                                        </div>

                                        {selectedReport ? (
                                            <div className="bg-white border border-[#1E6F46]/40 rounded-2xl p-3 flex items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="text-xs font-extrabold text-[#17261E] truncate">
                                                        🎯{' '}
                                                        {selectedReport.codex_species?.name ||
                                                            selectedReport.species_id}
                                                    </div>
                                                    <div className="text-[10.5px] text-[#5C6B63] mt-0.5">
                                                        Raggio area:{' '}
                                                        <strong className="text-[#1E6F46]">
                                                            {formatRadiusLabel(radiusMeters)}
                                                        </strong>{' '}
                                                        •{' '}
                                                        <strong className="text-[#D97706]">
                                                            {linkedReportIds.length || 1}{' '}
                                                            {(linkedReportIds.length || 1) === 1
                                                                ? 'segnalazione inclusa'
                                                                : 'segnalazioni incluse'}
                                                        </strong>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => setMapPickerOpen(true)}
                                                    className="bg-[#E6F4EC] text-[#1E6F46] text-[10.5px] font-extrabold px-2.5 py-1.5 rounded-xl shrink-0 cursor-pointer"
                                                >
                                                    Modifica area
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setMapPickerOpen(true)}
                                                className="w-full bg-white hover:bg-[#F3EFE6]/60 border-2 border-dashed border-[#D97706]/50 rounded-2xl p-3.5 text-center space-y-1 transition cursor-pointer"
                                            >
                                                <div className="text-xs font-extrabold text-[#D97706] flex items-center justify-center gap-1.5">
                                                    <span>Seleziona dalla mappa il rifiuto e l&apos;area *</span>
                                                </div>
                                                <p className="text-[10px] text-[#5C6B63]">
                                                    Scegli una segnalazione esistente e imposta il raggio d&apos;azione
                                                    fino a 1 km
                                                </p>
                                            </button>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-[#17261E] mb-1">
                                            Titolo del Raid *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            placeholder="Scegli un titolo per l'iniziativa..."
                                            className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#1E6F46]"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="flex items-center justify-between text-[11px] font-bold text-[#17261E] mb-1">
                                                <span>Comune *</span>
                                                {detectingMunicipality && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] text-[#1E6F46]">
                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                        Rilevo...
                                                    </span>
                                                )}
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={municipality}
                                                onChange={(e) => setMunicipality(e.target.value)}
                                                placeholder={
                                                    detectingMunicipality ? 'Rilevamento...' : 'Comune interessato'
                                                }
                                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#1E6F46]"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-bold text-[#17261E] mb-1">
                                                Data e Ora
                                            </label>
                                            <input
                                                type="datetime-local"
                                                value={eventDate}
                                                onChange={(e) => setEventDate(e.target.value)}
                                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#1E6F46]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-[#17261E] mb-0.5">
                                            Punto di Ritrovo (anche diverso dall&apos;area del rifiuto)
                                        </label>
                                        <p className="text-[10px] text-[#5C6B63] mb-1">
                                            Indica un luogo comodo e sicuro dove i volontari si incontreranno
                                            prima di raggiungere l&apos;area da bonificare.
                                        </p>
                                        <input
                                            type="text"
                                            value={meetingPoint}
                                            onChange={(e) => setMeetingPoint(e.target.value)}
                                            placeholder="Es. Parcheggio ingresso riserva, Piazza principale..."
                                            className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#1E6F46]"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-[#17261E] mb-0.5">
                                            Descrizione intervento, info utili e attrezzatura consigliata *
                                        </label>
                                        <p className="text-[10px] text-[#5C6B63] mb-1">
                                            Inserisci una breve descrizione dell&apos;area, durata stimata,
                                            accessibilità e cosa portare (guanti, sacchi, stivali, acqua).
                                        </p>
                                        <textarea
                                            rows={3}
                                            required
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            placeholder="Es. Raccolta rifiuti lungo il sentiero sterrato (durata circa 2 ore, percorso pianeggiante). Consigliati guanti antitaglio, scarpe chiuse, sacchi resistenti e borraccia d'acqua. Punto deposito sacchi concordato all'ingresso."
                                            className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#1E6F46]"
                                        />
                                    </div>
                                </div>

                                {createError && (
                                    <p className="text-[11px] font-semibold text-[#D93848]">{createError}</p>
                                )}

                                <button
                                    type="submit"
                                    disabled={creatingRaid || !selectedReport}
                                    className="w-full bg-[#1E6F46] hover:bg-[#175736] disabled:opacity-45 text-white font-extrabold text-xs py-3 rounded-2xl cursor-pointer transition"
                                >
                                    {creatingRaid ? 'Invio proposta...' : 'Invia Proposta al Comune'}
                                </button>
                            </>
                        )}
                    </form>
                </div>
            )}

            {/* Selettore Mappa Interattivo ancorato ai rifiuti + raggio area vasta */}
            {mapPickerOpen && (
                <RaidLocationPicker
                    initialReportId={selectedReport?.id}
                    initialRadius={radiusMeters}
                    openReports={openReports}
                    onClose={() => setMapPickerOpen(false)}
                    onConfirm={({ primaryReport, radiusMeters: newRadius, linkedReportIds: ids }) => {
                        setSelectedReport(primaryReport);
                        setRadiusMeters(newRadius);
                        setLinkedReportIds(ids);
                        setCreateError(null);
                        setMapPickerOpen(false);
                        detectMunicipalityFromCoords(primaryReport.lat, primaryReport.lng);
                    }}
                />
            )}

            {/* Modale Concludi Clean Raid */}
            {closingRaid && (
                <div
                    className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setClosingRaid(null)}
                >
                    <form
                        onSubmit={handleCompleteRaid}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E6F46]">
                                    Rendicontazione Finale
                                </span>
                                <h3 className="text-base font-extrabold text-[#17261E]">
                                    Concludi Clean Raid
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setClosingRaid(null)}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#17261E] mb-1">
                                Sacchi di rifiuti raccolti
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={bagsCount}
                                onChange={(e) => setBagsCount(e.target.value)}
                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-sm font-extrabold"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-[#17261E] mb-1">
                                Foto riepilogativa del bottino raccolto
                            </label>
                            <input
                                ref={summaryPhotoRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                        setSummaryFile(f);
                                        setSummaryPreview(URL.createObjectURL(f));
                                    }
                                }}
                                className="hidden"
                            />

                            {summaryPreview ? (
                                <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD2]">
                                    <img
                                        src={summaryPreview}
                                        alt="Anteprima chiusura"
                                        className="w-full h-36 object-cover"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => summaryPhotoRef.current?.click()}
                                        className="absolute bottom-2 right-2 bg-[#17261E]/85 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                                    >
                                        Cambia foto
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => summaryPhotoRef.current?.click()}
                                    className="w-full py-6 bg-white border-2 border-dashed border-[#1E6F46]/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-[#1E6F46] cursor-pointer"
                                >
                                    <Camera className="w-5 h-5" />
                                    <span className="text-xs font-bold">Carica foto del risultato</span>
                                </button>
                            )}
                        </div>

                        <div className="bg-[#E6F4EC] border border-[#1E6F46]/25 rounded-xl p-2.5 flex items-center gap-2 text-[11px] font-bold text-[#1E6F46]">
                            <Sparkles className="w-4 h-4 shrink-0" />
                            <span>
                                Chiusura evento: +150 XP all&apos;organizzatore e +100 XP a ogni
                                partecipante
                            </span>
                        </div>

                        {closeError && (
                            <p className="text-[11px] font-semibold text-[#D93848]">{closeError}</p>
                        )}

                        <button
                            type="submit"
                            disabled={submittingClose}
                            className="w-full bg-[#1E6F46] hover:bg-[#175736] disabled:opacity-50 text-white font-extrabold text-xs py-3 rounded-2xl cursor-pointer transition"
                        >
                            {submittingClose ? 'Salvataggio...' : 'Segna Raid come Svolto'}
                        </button>
                    </form>
                </div>
            )}

            <BottomNav unlockedCount={unlockedCount} totalSpecies={totalSpeciesCount} />
        </div>
    );
}