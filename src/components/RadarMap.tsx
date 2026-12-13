'use client';

import { useEffect, useRef, useState } from 'react';
import {
    MapContainer,
    TileLayer,
    Marker,
    Circle,
    useMap,
    useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { TrashReport, CleanStop, CleanRaid } from '@/types/database';
import {
    LocateFixed,
    Flag,
    X,
    Calendar,
    MapPin,
    Trophy,
    Footprints,
    Sparkles,
    CheckCircle2,
    Eye,
    EyeOff,
    Camera,
    Navigation,
    AlertCircle,
    ShoppingBag,
    Layers,
    Droplets,
    Plus,
    Maximize2,
    Trash2,
    LogIn,
    UserCheck,
} from 'lucide-react';

const CLEAN_VERIFICATION_RADIUS_METERS = 25;

interface ExtendedCleanRaid extends CleanRaid {
    radius_meters?: number | null;
    linked_report_ids?: string[] | null;
}

interface RadarMapProps {
    currentUserId?: string | null;
    reports: TrashReport[];
    cleanStops: CleanStop[];
    raids: ExtendedCleanRaid[];
    onReportCleaned?: (reportId: string, cleanedPhotoUrl?: string) => void;
}

interface LayerVisibility {
    openReports: boolean;
    cleanedReports: boolean;
    upcomingRaids: boolean;
    completedRaids: boolean;
    cleanStops: boolean;
}

function getDistanceMeters(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const R = 6371e3;
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
        Math.cos(phi1) *
        Math.cos(phi2) *
        Math.sin(deltaLambda / 2) *
        Math.sin(deltaLambda / 2);

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function isRaidCompleted(status: string): boolean {
    const normalized = (status || '').toLowerCase();
    return ['completed', 'finished', 'done', 'svolto'].includes(normalized);
}

function formatRadiusLabel(meters?: number | null): string {
    const m = meters ?? 150;
    return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;
}

const userCompassIcon = L.divIcon({
    className: 'custom-expedition-pin',
    html: `
    <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
      <div class="compass-ping" style="position: absolute; width: 34px; height: 34px; border-radius: 9999px; background: rgba(30, 111, 70, 0.35);"></div>
      <div style="width: 22px; height: 22px; border-radius: 9999px; background: #1E6F46; border: 2.5px solid #FFFFFF; box-shadow: 0 3px 10px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center;">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="#FFFFFF"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
      </div>
    </div>
  `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
});

const createFirstDiscoveryIcon = (dexNum: number, name: string, xp = 50) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -46px);">
        <div style="background: #D93848; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">📍</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; opacity: 0.92;">1ª Scoperta • #${String(dexNum).padStart(3, '0')}</div>
            <div style="font-size: 11px; font-weight: 700;">${name} (+${xp} XP)</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #D93848; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [175, 52],
        iconAnchor: [14, 48],
    });

const createCleanedFirstDiscoveryIcon = (dexNum: number, name: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-12px, -38px);">
        <div style="background: #1E6F46; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 9999px; padding: 4px 10px; box-shadow: 0 3px 10px rgba(0,0,0,0.24); white-space: nowrap; display: flex; align-items: center; gap: 4px;">
          <span style="font-size: 11px;">✅</span>
          <span style="font-size: 10px; font-weight: 700;">1ª Scoperta #${String(dexNum).padStart(3, '0')} • ${name}</span>
        </div>
        <div style="width: 9px; height: 9px; border-radius: 9999px; background: #1E6F46; border: 2px solid #FFFFFF; margin-left: 8px; margin-top: 2px;"></div>
      </div>
    `,
        iconSize: [175, 44],
        iconAnchor: [12, 40],
    });

const createStopPillIcon = (name: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -44px);">
        <div style="background: #0284C7; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.85); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">💧</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 11px; font-weight: 700;">Clean Stop</div>
            <div style="font-size: 9.5px; opacity: 0.92;">${name}</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #0284C7; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [150, 50],
        iconAnchor: [14, 46],
    });

const createUpcomingRaidIcon = (title: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -44px);">
        <div style="background: #D97706; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">🚩</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase;">Raid in organizzazione</div>
            <div style="font-size: 11px; font-weight: 700;">${title}</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #D97706; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [175, 52],
        iconAnchor: [14, 48],
    });

const createCompletedRaidIcon = (title: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -44px);">
        <div style="background: #14532D; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">🏆</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase;">Raid Svolto</div>
            <div style="font-size: 11px; font-weight: 700;">${title}</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #14532D; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [165, 52],
        iconAnchor: [14, 48],
    });

function MapFocusHandler({
    userPos,
    fallbackPos,
}: {
    userPos: [number, number] | null;
    fallbackPos: [number, number] | null;
}) {
    const map = useMap();
    const centeredOnUserRef = useRef(false);
    const centeredOnFallbackRef = useRef(false);

    useEffect(() => {
        if (!map) return;

        if (userPos && !centeredOnUserRef.current) {
            map.flyTo(userPos, 15, { duration: 1.1 });
            centeredOnUserRef.current = true;
            return;
        }

        if (!userPos && fallbackPos && !centeredOnFallbackRef.current) {
            map.setView(fallbackPos, 14);
            centeredOnFallbackRef.current = true;
        }
    }, [userPos, fallbackPos, map]);

    return null;
}

function MapClickStopPlacer({
    active,
    onPick,
}: {
    active: boolean;
    onPick: (lat: number, lng: number) => void;
}) {
    useMapEvents({
        click(e) {
            if (active) {
                onPick(e.latlng.lat, e.latlng.lng);
            }
        },
    });
    return null;
}

function RecenterButton({ position }: { position: [number, number] | null }) {
    const map = useMap();
    if (!position) return null;

    return (
        <button
            type="button"
            onClick={() => map.flyTo(position, 15)}
            className="fixed bottom-24 right-4 z-900 w-11 h-11 rounded-full bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E2DDD2] text-[#17261E] flex items-center justify-center shadow-lg hover:border-[#1E6F46] hover:text-[#1E6F46] transition cursor-pointer"
            title="Centra sulla mia posizione"
        >
            <LocateFixed className="w-5 h-5" />
        </button>
    );
}

export function RadarMap({
    currentUserId = null,
    reports,
    cleanStops: initialCleanStops,
    raids,
    onReportCleaned,
}: RadarMapProps) {
    const supabase = createClient();
    const cameraInputRef = useRef<HTMLInputElement | null>(null);

    const [isMounted, setIsMounted] = useState(false);
    const [userPos, setUserPos] = useState<[number, number] | null>(null);
    const [isMunicipalityAdmin, setIsMunicipalityAdmin] = useState(false);
    const [onlyMineFilter, setOnlyMineFilter] = useState(false);

    const [cleanStopsList, setCleanStopsList] = useState<CleanStop[]>(initialCleanStops);
    const [selectedReport, setSelectedReport] = useState<TrashReport | null>(null);
    const [selectedRaid, setSelectedRaid] = useState<ExtendedCleanRaid | null>(null);
    const [selectedStop, setSelectedStop] = useState<CleanStop | null>(null);

    const [layers, setLayers] = useState<LayerVisibility>({
        openReports: true,
        cleanedReports: true,
        upcomingRaids: true,
        completedRaids: true,
        cleanStops: true,
    });

    const [cleanModalOpen, setCleanModalOpen] = useState(false);
    const [capturedFile, setCapturedFile] = useState<File | null>(null);
    const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
    const [liveGps, setLiveGps] = useState<[number, number] | null>(null);
    const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
    const [gpsLoading, setGpsLoading] = useState(false);
    const [submittingClean, setSubmittingClean] = useState(false);
    const [cleanError, setCleanError] = useState<string | null>(null);

    const [placingStopMode, setPlacingStopMode] = useState(false);
    const [stopModalOpen, setStopModalOpen] = useState(false);
    const [stopName, setStopName] = useState('');
    const [stopType, setStopType] = useState('fontana_potabile');
    const [stopLat, setStopLat] = useState('');
    const [stopLng, setStopLng] = useState('');
    const [savingStop, setSavingStop] = useState(false);
    const [stopError, setStopError] = useState<string | null>(null);

    useEffect(() => {
        setCleanStopsList(initialCleanStops);
    }, [initialCleanStops]);

    useEffect(() => {
        setIsMounted(true);

        if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    setUserPos([pos.coords.latitude, pos.coords.longitude]);
                },
                () => { },
                { enableHighAccuracy: true }
            );
        }

        async function checkAdminRole() {
            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single();
            if (data?.role === 'municipality' || data?.role === 'admin') {
                setIsMunicipalityAdmin(true);
            }
        }

        checkAdminRole();
    }, [supabase]);

    const toggleLayer = (key: keyof LayerVisibility) => {
        setLayers((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const setAllLayers = (visible: boolean) => {
        setLayers({
            openReports: visible,
            cleanedReports: visible,
            upcomingRaids: visible,
            completedRaids: visible,
            cleanStops: visible,
        });
    };

    const defaultCenter: [number, number] = userPos || [37.75, 15.22];

    const scopedReports =
        currentUserId && onlyMineFilter
            ? reports.filter((r) => r.user_id === currentUserId)
            : reports;

    const openReports = scopedReports.filter((r) => r.status !== 'cleaned');
    const cleanedReports = scopedReports.filter((r) => r.status === 'cleaned');
    const visibleReports = [
        ...(layers.openReports ? openReports : []),
        ...(layers.cleanedReports ? cleanedReports : []),
    ];

    const scopedRaids =
        currentUserId && onlyMineFilter
            ? raids.filter((r) => r.creator_id === currentUserId)
            : raids;

    const upcomingRaids = scopedRaids.filter((r) => !isRaidCompleted(r.status));
    const completedRaids = scopedRaids.filter((r) => isRaidCompleted(r.status));
    const visibleRaids = [
        ...(layers.upcomingRaids ? upcomingRaids : []),
        ...(layers.completedRaids ? completedRaids : []),
    ];

    const visibleStops = layers.cleanStops ? cleanStopsList : [];

    const allLayersActive = Object.values(layers).every(Boolean);

    const fallbackPos: [number, number] | null =
        reports.length > 0
            ? [reports[0].lat, reports[0].lng]
            : raids.length > 0
                ? [raids[0].lat, raids[0].lng]
                : cleanStopsList.length > 0
                    ? [cleanStopsList[0].lat, cleanStopsList[0].lng]
                    : null;

    const closeAllDrawers = () => {
        setSelectedReport(null);
        setSelectedRaid(null);
        setSelectedStop(null);
        setCleanModalOpen(false);
    };

    const refreshLiveGps = () => {
        if (!('geolocation' in navigator)) {
            setCleanError('Geolocalizzazione non supportata da questo browser.');
            return;
        }
        setGpsLoading(true);
        setCleanError(null);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const coords: [number, number] = [
                    pos.coords.latitude,
                    pos.coords.longitude,
                ];
                setLiveGps(coords);
                setGpsAccuracy(
                    typeof pos.coords.accuracy === 'number'
                        ? Math.round(pos.coords.accuracy)
                        : null
                );
                setUserPos(coords);
                setGpsLoading(false);
            },
            () => {
                setGpsLoading(false);
                setCleanError(
                    'Impossibile rilevare il GPS. Attiva la posizione sul dispositivo.'
                );
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const openCleanVerification = () => {
        if (!currentUserId) return;
        setCapturedFile(null);
        setCapturedPreview(null);
        setGpsAccuracy(null);
        setCleanError(null);
        setCleanModalOpen(true);
        refreshLiveGps();
    };

    const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCapturedFile(file);
        setCapturedPreview(URL.createObjectURL(file));
        setCleanError(null);
        refreshLiveGps();
    };

    const handleConfirmClean = async () => {
        if (!selectedReport || !capturedFile || !liveGps || !currentUserId) return;

        setSubmittingClean(true);
        setCleanError(null);

        try {
            const formData = new FormData();
            formData.append('reportId', selectedReport.id);
            formData.append('lat', String(liveGps[0]));
            formData.append('lng', String(liveGps[1]));
            formData.append('photo', capturedFile);

            const res = await fetch('/api/reports/clean', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();

            if (!res.ok) {
                setCleanError(data.error || 'Verifica non superata.');
                return;
            }

            const updated: TrashReport = {
                ...selectedReport,
                status: 'cleaned',
                cleaned_at: data.cleaned_at,
                cleaned_photo_url: data.cleaned_photo_url,
            };

            setSelectedReport(updated);
            setCleanModalOpen(false);
            onReportCleaned?.(selectedReport.id, data.cleaned_photo_url);
        } catch {
            setCleanError('Errore di connessione durante l’invio.');
        } finally {
            setSubmittingClean(false);
        }
    };

    const handleCreateCleanStop = async (e: React.FormEvent) => {
        e.preventDefault();
        setStopError(null);

        const parsedLat = parseFloat(stopLat);
        const parsedLng = parseFloat(stopLng);

        if (!stopName.trim() || Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
            setStopError('Inserisci il nome del punto e coordinate GPS valide.');
            return;
        }

        setSavingStop(true);
        try {
            const { data: created, error } = await supabase
                .from('clean_stops')
                .insert({
                    name: stopName.trim(),
                    stop_type: stopType,
                    lat: parsedLat,
                    lng: parsedLng,
                })
                .select('*')
                .single();

            if (error || !created) {
                throw new Error(error?.message || 'Errore creazione Clean Stop.');
            }

            setCleanStopsList((prev) => [...prev, created as CleanStop]);
            setStopName('');
            setStopModalOpen(false);
            setPlacingStopMode(false);
        } catch (err: unknown) {
            setStopError(err instanceof Error ? err.message : 'Errore imprevisto.');
        } finally {
            setSavingStop(false);
        }
    };

    const handleDeleteCleanStop = async (stopId: string) => {
        const { error } = await supabase.from('clean_stops').delete().eq('id', stopId);
        if (!error) {
            setCleanStopsList((prev) => prev.filter((s) => s.id !== stopId));
            setSelectedStop(null);
        }
    };

    const distanceToTarget =
        selectedReport && liveGps
            ? Math.round(
                getDistanceMeters(
                    selectedReport.lat,
                    selectedReport.lng,
                    liveGps[0],
                    liveGps[1]
                )
            )
            : null;

    const isWithinRange =
        distanceToTarget !== null &&
        distanceToTarget <= CLEAN_VERIFICATION_RADIUS_METERS;

    if (!isMounted) {
        return (
            <div className="relative w-full h-[calc(100vh-64px)] bg-[#FAF8F3]" />
        );
    }

    const isOwnReport = Boolean(
        currentUserId && selectedReport && selectedReport.user_id === currentUserId
    );
    const authorNickname =
        selectedReport?.profiles?.nickname?.trim() || 'Esploratore della community';

    return (
        <div className="relative w-full h-[calc(100vh-64px)]">
            {placingStopMode && (
                <div className="fixed top-18 left-4 right-4 z-950 max-w-md mx-auto bg-[#0284C7] text-white rounded-2xl px-4 py-2.5 shadow-xl flex items-center justify-between gap-2 text-xs font-bold">
                    <span>Tocca il punto esatto sulla mappa per posizionare il Clean Stop</span>
                    <button
                        type="button"
                        onClick={() => setPlacingStopMode(false)}
                        className="bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer shrink-0"
                    >
                        Annulla
                    </button>
                </div>
            )}

            {isMunicipalityAdmin &&
                !placingStopMode &&
                !selectedReport &&
                !selectedRaid &&
                !selectedStop && (
                    <button
                        type="button"
                        onClick={() => {
                            closeAllDrawers();
                            setStopError(null);
                            if (userPos) {
                                setStopLat(userPos[0].toFixed(6));
                                setStopLng(userPos[1].toFixed(6));
                            }
                            setPlacingStopMode(true);
                        }}
                        className="fixed bottom-38 right-4 z-900 bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-extrabold px-3 py-2.5 rounded-full shadow-lg flex items-center gap-1.5 transition cursor-pointer"
                        title="Aggiungi un punto di supporto (fontana, isola ecologica)"
                    >
                        <Droplets className="w-3.5 h-3.5" />
                        <Plus className="w-3 h-3 -ml-1" />
                        <span>Clean Stop</span>
                    </button>
                )}

            <MapContainer
                center={defaultCenter}
                zoom={13}
                zoomControl={false}
                className="w-full h-full z-0"
            >
                <TileLayer
                    attribution="&copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
                <TileLayer
                    attribution="&copy; Esri"
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                />

                {selectedRaid && (
                    <Circle
                        center={[selectedRaid.lat, selectedRaid.lng]}
                        radius={selectedRaid.radius_meters ?? 150}
                        pathOptions={{
                            color: isRaidCompleted(selectedRaid.status) ? '#1E6F46' : '#D97706',
                            weight: 2.5,
                            fillColor: isRaidCompleted(selectedRaid.status)
                                ? '#1E6F46'
                                : '#D97706',
                            fillOpacity: 0.22,
                        }}
                    />
                )}

                {userPos && <Marker position={userPos} icon={userCompassIcon} />}

                {visibleReports.map((rep) => {
                    const isCleaned = rep.status === 'cleaned';
                    const speciesName = rep.codex_species?.name || rep.species_id;
                    const dexNum = rep.codex_species?.dex_number || 0;

                    return (
                        <Marker
                            key={rep.id}
                            position={[rep.lat, rep.lng]}
                            icon={
                                isCleaned
                                    ? createCleanedFirstDiscoveryIcon(dexNum, speciesName)
                                    : createFirstDiscoveryIcon(
                                        dexNum,
                                        speciesName,
                                        rep.codex_species?.xp_report ??
                                        rep.codex_species?.base_xp ??
                                        50
                                    )
                            }
                            eventHandlers={{
                                click: () => {
                                    if (placingStopMode) return;
                                    closeAllDrawers();
                                    setSelectedReport(rep);
                                },
                            }}
                        />
                    );
                })}

                {visibleStops.map((stop) => (
                    <Marker
                        key={stop.id}
                        position={[stop.lat, stop.lng]}
                        icon={createStopPillIcon(stop.name)}
                        eventHandlers={{
                            click: () => {
                                if (placingStopMode) return;
                                closeAllDrawers();
                                setSelectedStop(stop);
                            },
                        }}
                    />
                ))}

                {visibleRaids.map((raid) => {
                    const completed = isRaidCompleted(raid.status);
                    return (
                        <Marker
                            key={raid.id}
                            position={[raid.lat, raid.lng]}
                            icon={
                                completed
                                    ? createCompletedRaidIcon(raid.title)
                                    : createUpcomingRaidIcon(raid.title)
                            }
                            eventHandlers={{
                                click: () => {
                                    if (placingStopMode) return;
                                    closeAllDrawers();
                                    setSelectedRaid(raid);
                                },
                            }}
                        />
                    );
                })}

                <MapClickStopPlacer
                    active={placingStopMode}
                    onPick={(lat, lng) => {
                        setStopLat(lat.toFixed(6));
                        setStopLng(lng.toFixed(6));
                        setPlacingStopMode(false);
                        setStopModalOpen(true);
                    }}
                />
                <MapFocusHandler userPos={userPos} fallbackPos={fallbackPos} />
                <RecenterButton position={userPos} />
            </MapContainer>

            {!selectedReport && !selectedRaid && !selectedStop && (
                <div className="fixed bottom-24 left-4 z-900 bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-[11px] font-medium text-[#17261E] shadow-md space-y-1.5 min-w-55">
                    <div className="flex items-center justify-between pb-1 border-b border-[#E2DDD2]/80">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                            <Layers className="w-3 h-3 text-[#1E6F46]" />
                            Livelli Mappa
                        </span>
                        <button
                            type="button"
                            onClick={() => setAllLayers(!allLayersActive)}
                            className="text-[10px] font-extrabold text-[#1E6F46] hover:underline cursor-pointer"
                        >
                            {allLayersActive ? 'Nascondi tutti' : 'Mostra tutti'}
                        </button>
                    </div>

                    {currentUserId && (
                        <button
                            type="button"
                            onClick={() => setOnlyMineFilter(!onlyMineFilter)}
                            className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-xl border text-[10.5px] font-extrabold transition cursor-pointer ${onlyMineFilter
                                    ? 'bg-[#E6F4EC] border-[#1E6F46]/35 text-[#1E6F46]'
                                    : 'bg-[#F3EFE6] border-[#E2DDD2] text-[#17261E]'
                                }`}
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>
                                    {onlyMineFilter ? 'Solo i miei pin' : 'Tutta la community'}
                                </span>
                            </span>
                            <span className="text-[9.5px] underline">Cambia</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => toggleLayer('openReports')}
                        aria-pressed={layers.openReports}
                        className="flex items-center justify-between gap-2.5 w-full text-left hover:text-[#D93848] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${layers.openReports ? 'bg-[#D93848]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={layers.openReports ? '' : 'line-through opacity-55'}>
                                1ª Scoperta attiva ({openReports.length})
                            </span>
                        </span>
                        {layers.openReports ? (
                            <Eye className="w-3.5 h-3.5 text-[#D93848] shrink-0" />
                        ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#5C6B63] shrink-0" />
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => toggleLayer('cleanedReports')}
                        aria-pressed={layers.cleanedReports}
                        className="flex items-center justify-between gap-2.5 w-full text-left hover:text-[#1E6F46] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${layers.cleanedReports ? 'bg-[#1E6F46]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={layers.cleanedReports ? '' : 'line-through opacity-55'}>
                                1ª Scoperta bonificata ({cleanedReports.length})
                            </span>
                        </span>
                        {layers.cleanedReports ? (
                            <Eye className="w-3.5 h-3.5 text-[#1E6F46] shrink-0" />
                        ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#5C6B63] shrink-0" />
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => toggleLayer('upcomingRaids')}
                        aria-pressed={layers.upcomingRaids}
                        className="flex items-center justify-between gap-2.5 w-full text-left hover:text-[#D97706] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${layers.upcomingRaids ? 'bg-[#D97706]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={layers.upcomingRaids ? '' : 'line-through opacity-55'}>
                                Raid in organizzazione ({upcomingRaids.length})
                            </span>
                        </span>
                        {layers.upcomingRaids ? (
                            <Eye className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#5C6B63] shrink-0" />
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => toggleLayer('completedRaids')}
                        aria-pressed={layers.completedRaids}
                        className="flex items-center justify-between gap-2.5 w-full text-left hover:text-[#14532D] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${layers.completedRaids ? 'bg-[#14532D]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={layers.completedRaids ? '' : 'line-through opacity-55'}>
                                Raid svolti ({completedRaids.length})
                            </span>
                        </span>
                        {layers.completedRaids ? (
                            <Eye className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
                        ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#5C6B63] shrink-0" />
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => toggleLayer('cleanStops')}
                        aria-pressed={layers.cleanStops}
                        className="flex items-center justify-between gap-2.5 w-full text-left hover:text-[#0284C7] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${layers.cleanStops ? 'bg-[#0284C7]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={layers.cleanStops ? '' : 'line-through opacity-55'}>
                                Clean Stop ({cleanStopsList.length})
                            </span>
                        </span>
                        {layers.cleanStops ? (
                            <Eye className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                        ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#5C6B63] shrink-0" />
                        )}
                    </button>
                </div>
            )}

            {selectedReport && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            {selectedReport.status === 'cleaned' ? (
                                <span className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/30 text-[#1E6F46] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    1ª Scoperta Bonificata
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 bg-[#FEE2E2] border border-[#D93848]/30 text-[#D93848] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                    <Sparkles className="w-3 h-3" />
                                    1° Avvistamento del Genere
                                </span>
                            )}

                            <button
                                onClick={closeAllDrawers}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] hover:text-[#17261E] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 flex gap-3.5 items-center">
                            {selectedReport.status === 'cleaned' &&
                                selectedReport.cleaned_photo_url ? (
                                <div className="flex gap-1.5 shrink-0">
                                    <div className="relative">
                                        <img
                                            src={selectedReport.photo_url}
                                            alt="Prima"
                                            className="w-16 h-20 rounded-xl object-cover border border-[#E2DDD2]"
                                        />
                                        <span className="absolute bottom-1 left-1 bg-black/65 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
                                            PRIMA
                                        </span>
                                    </div>
                                    <div className="relative">
                                        <img
                                            src={selectedReport.cleaned_photo_url}
                                            alt="Dopo"
                                            className="w-16 h-20 rounded-xl object-cover border-2 border-[#1E6F46]"
                                        />
                                        <span className="absolute bottom-1 left-1 bg-[#1E6F46] text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
                                            DOPO
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <img
                                    src={selectedReport.photo_url}
                                    alt="Rifiuto segnalato"
                                    className="w-20 h-20 rounded-xl object-cover border border-[#E2DDD2] shrink-0"
                                />
                            )}

                            <div className="min-w-0 flex-1">
                                <div
                                    className={`text-[11px] font-bold uppercase tracking-wide ${selectedReport.status === 'cleaned'
                                            ? 'text-[#1E6F46]'
                                            : 'text-[#D93848]'
                                        }`}
                                >
                                    #{String(selectedReport.codex_species?.dex_number || 0).padStart(3, '0')}{' '}
                                    - {selectedReport.codex_species?.category || 'Rifiuto'}
                                </div>
                                <h3 className="font-extrabold text-base text-[#17261E] truncate">
                                    {selectedReport.codex_species?.name || selectedReport.species_id}
                                </h3>
                                <p className="text-[11px] font-semibold text-[#1E6F46] mt-0.5 truncate">
                                    {isOwnReport
                                        ? 'Tua segnalazione'
                                        : `Segnalato da ${authorNickname}`}
                                </p>
                                {selectedReport.created_at && (
                                    <p className="text-[10.5px] text-[#5C6B63] mt-0.5">
                                        Primo avvistamento il{' '}
                                        <strong className="text-[#17261E]">
                                            {new Date(selectedReport.created_at).toLocaleDateString('it-IT')}
                                        </strong>
                                    </p>
                                )}
                                {selectedReport.cleaned_at && (
                                    <p className="text-[10.5px] font-semibold text-[#1E6F46] mt-0.5">
                                        Ripulita il{' '}
                                        {new Date(selectedReport.cleaned_at).toLocaleDateString('it-IT')}
                                    </p>
                                )}
                            </div>
                        </div>

                        {selectedReport.status !== 'cleaned' ? (
                            <>
                                <div className="bg-[#FDE68A]/65 border border-[#F59E0B]/40 rounded-xl px-3 py-2 flex items-center justify-center gap-2 text-xs font-bold text-[#78350F]">
                                    <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                                    <span>Bonifica verificata: +100 XP</span>
                                </div>

                                {currentUserId ? (
                                    <div className="space-y-2">
                                        <button
                                            type="button"
                                            onClick={openCleanVerification}
                                            className="w-full bg-[#1E6F46] hover:bg-[#175736] text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                                        >
                                            <Camera className="w-4 h-4" />
                                            <span>VERIFICA PULIZIA SUL POSTO (+100 XP)</span>
                                        </button>

                                        <div className="grid grid-cols-2 gap-2">
                                            <Link
                                                href={`/raids?lat=${selectedReport.lat}&lng=${selectedReport.lng}&reportId=${encodeURIComponent(
                                                    selectedReport.id
                                                )}&species=${encodeURIComponent(
                                                    selectedReport.codex_species?.name || selectedReport.species_id
                                                )}`}
                                                className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
                                            >
                                                <Flag className="w-3.5 h-3.5 text-[#D97706]" />
                                                <span>Organizza Raid</span>
                                            </Link>

                                            <a
                                                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedReport.lat},${selectedReport.lng}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
                                            >
                                                <Footprints className="w-3.5 h-3.5 text-[#1E6F46]" />
                                                <span>Raggiungi</span>
                                            </a>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <Link
                                            href="/login"
                                            className="w-full bg-[#1E6F46] hover:bg-[#175736] text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm transition"
                                        >
                                            <LogIn className="w-4 h-4" />
                                            <span>ACCEDI PER VERIFICARE BONIFICA (+100 XP)</span>
                                        </Link>

                                        <a
                                            href={`https://www.google.com/maps/dir/?api=1&destination=${selectedReport.lat},${selectedReport.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
                                        >
                                            <Footprints className="w-3.5 h-3.5 text-[#1E6F46]" />
                                            <span>Indicazioni sul posto</span>
                                        </a>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="bg-[#E6F4EC] border border-[#1E6F46]/25 rounded-xl px-3 py-2.5 text-center text-xs font-bold text-[#1E6F46]">
                                Punto di prima scoperta bonificato e verificato.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {cleanModalOpen && selectedReport && currentUserId && (
                <div className="fixed inset-0 z-1000 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="max-w-sm w-full bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-5 shadow-2xl space-y-4">
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E6F46]">
                                    Verifica sul Campo
                                </span>
                                <h4 className="font-extrabold text-base text-[#17261E]">
                                    Conferma Bonifica Area
                                </h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCleanModalOpen(false)}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div
                            className={`rounded-2xl p-3 border text-xs flex items-center justify-between ${isWithinRange
                                    ? 'bg-[#E6F4EC] border-[#1E6F46]/30 text-[#1E6F46]'
                                    : 'bg-white border-[#E2DDD2] text-[#5C6B63]'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <Navigation className="w-4 h-4 shrink-0" />
                                <div>
                                    {gpsLoading ? (
                                        <span className="font-bold">Rilevamento GPS in corso...</span>
                                    ) : distanceToTarget !== null ? (
                                        <div>
                                            <span className="font-bold">
                                                Distanza dal punto: {distanceToTarget}m{' '}
                                                {isWithinRange
                                                    ? '(Nel raggio valido)'
                                                    : `(Max ${CLEAN_VERIFICATION_RADIUS_METERS}m)`}
                                            </span>
                                            {gpsAccuracy !== null && (
                                                <div className="text-[10px] opacity-80">
                                                    Precisione GPS: ±{gpsAccuracy}m
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="font-bold">Posizione GPS non rilevata</span>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={refreshLiveGps}
                                className="text-[11px] font-extrabold underline cursor-pointer shrink-0 ml-2"
                            >
                                Aggiorna
                            </button>
                        </div>

                        <input
                            ref={cameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleCameraCapture}
                            className="hidden"
                        />

                        {capturedPreview ? (
                            <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD2]">
                                <img
                                    src={capturedPreview}
                                    alt="Anteprima bonifica"
                                    className="w-full h-44 object-cover"
                                />
                                <button
                                    type="button"
                                    onClick={() => cameraInputRef.current?.click()}
                                    className="absolute bottom-2.5 right-2.5 bg-[#17261E]/85 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Camera className="w-3.5 h-3.5" />
                                    <span>Scatta di nuovo</span>
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => cameraInputRef.current?.click()}
                                className="w-full h-36 bg-white hover:bg-[#F3EFE6]/60 border-2 border-dashed border-[#1E6F46]/40 rounded-2xl flex flex-col items-center justify-center gap-2 text-[#1E6F46] transition cursor-pointer"
                            >
                                <div className="w-11 h-11 rounded-full bg-[#E6F4EC] flex items-center justify-center">
                                    <Camera className="w-5 h-5" />
                                </div>
                                <div className="text-center px-4">
                                    <div className="text-xs font-extrabold">
                                        Apri Fotocamera dal Vivo
                                    </div>
                                    <div className="text-[10px] text-[#5C6B63] mt-0.5">
                                        Inquadra l&apos;area ripulita con i rifiuti raccolti
                                    </div>
                                </div>
                            </button>
                        )}

                        {cleanError && (
                            <div className="bg-[#FEE2E2] border border-[#D93848]/30 rounded-xl p-2.5 flex items-start gap-2 text-[11px] font-semibold text-[#D93848]">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{cleanError}</span>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={handleConfirmClean}
                            disabled={!capturedFile || !isWithinRange || submittingClean}
                            className="w-full bg-[#1E6F46] hover:bg-[#175736] disabled:opacity-40 text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                                {submittingClean
                                    ? 'Verifica e salvataggio...'
                                    : 'CONFERMA BONIFICA (+100 XP)'}
                            </span>
                        </button>
                    </div>
                </div>
            )}

            {selectedRaid && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#D97706]/50 rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] space-y-3">
                        <div className="flex justify-between items-start gap-2">
                            <div>
                                {isRaidCompleted(selectedRaid.status) ? (
                                    <span className="inline-flex items-center gap-1 bg-[#E6F4EC] text-[#1E6F46] text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                                        <Trophy className="w-3 h-3" />
                                        Clean Raid Svolto • {selectedRaid.municipality_name}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                                        <Flag className="w-3 h-3" />
                                        In Organizzazione • {selectedRaid.municipality_name}
                                    </span>
                                )}
                                <h3 className="font-extrabold text-base text-[#17261E] mt-1">
                                    {selectedRaid.title}
                                </h3>
                            </div>
                            <button
                                onClick={closeAllDrawers}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {selectedRaid.summary_photo_url && (
                            <div className="rounded-2xl overflow-hidden border border-[#E2DDD2] aspect-video max-h-36">
                                <img
                                    src={selectedRaid.summary_photo_url}
                                    alt={selectedRaid.title}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}

                        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 text-xs text-[#5C6B63] space-y-1.5">
                            <p className="flex items-center gap-2 font-semibold text-[#17261E]">
                                <Maximize2 className="w-4 h-4 text-[#1E6F46]" />
                                <span>
                                    Perimetro area: raggio {formatRadiusLabel(selectedRaid.radius_meters)} (
                                    {selectedRaid.linked_report_ids?.length || 1}{' '}
                                    {(selectedRaid.linked_report_ids?.length || 1) === 1
                                        ? 'segnalazione'
                                        : 'segnalazioni'}
                                    )
                                </span>
                            </p>

                            {selectedRaid.event_date && (
                                <p className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-[#1E6F46]" />
                                    <span>
                                        {new Date(selectedRaid.event_date).toLocaleString('it-IT', {
                                            dateStyle: 'medium',
                                            timeStyle: 'short',
                                        })}
                                    </span>
                                </p>
                            )}
                            {selectedRaid.meeting_point && (
                                <p className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-[#0284C7]" />
                                    <span>Ritrovo: {selectedRaid.meeting_point}</span>
                                </p>
                            )}
                            {isRaidCompleted(selectedRaid.status) &&
                                typeof selectedRaid.bags_collected === 'number' && (
                                    <p className="flex items-center gap-2 font-bold text-[#1E6F46]">
                                        <ShoppingBag className="w-4 h-4" />
                                        <span>Sacchi raccolti: {selectedRaid.bags_collected}</span>
                                    </p>
                                )}
                        </div>

                        <Link
                            href="/raids"
                            className={`block w-full text-center text-white font-bold text-xs py-3 rounded-xl transition ${isRaidCompleted(selectedRaid.status)
                                    ? 'bg-[#1E6F46] hover:bg-[#175736]'
                                    : 'bg-[#D97706] hover:bg-[#B45309]'
                                }`}
                        >
                            {isRaidCompleted(selectedRaid.status)
                                ? 'Vedi Dettagli Raid Svolto'
                                : currentUserId
                                    ? 'Vai alla Missione & Partecipa'
                                    : 'Vedi Dettagli Clean Raid'}
                        </Link>
                    </div>
                </div>
            )}

            {selectedStop && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#0284C7]/40 rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] flex justify-between items-center gap-3">
                        <div>
                            <span className="text-[10px] font-bold text-[#0284C7] uppercase tracking-wider">
                                Clean Stop •{' '}
                                {(selectedStop.stop_type ?? 'punto_raccolta').replace('_', ' ')}
                            </span>
                            <h3 className="font-extrabold text-sm text-[#17261E] mt-0.5">
                                {selectedStop.name}
                            </h3>
                        </div>
                        <div className="flex items-center gap-2">
                            {isMunicipalityAdmin && (
                                <button
                                    type="button"
                                    onClick={() => handleDeleteCleanStop(selectedStop.id)}
                                    className="p-2 rounded-xl bg-[#FEE2E2] text-[#D93848] hover:bg-[#FCA5A5]/40 cursor-pointer"
                                    title="Rimuovi Clean Stop"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            )}
                            <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedStop.lat},${selectedStop.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-[#0284C7] text-white text-[11px] font-bold px-3 py-2 rounded-xl"
                            >
                                Indicazioni
                            </a>
                            <button
                                onClick={closeAllDrawers}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {stopModalOpen && isMunicipalityAdmin && (
                <div
                    className="fixed inset-0 z-1000 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setStopModalOpen(false)}
                >
                    <form
                        onSubmit={handleCreateCleanStop}
                        onClick={(e) => e.stopPropagation()}
                        className="max-w-sm w-full bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-5 shadow-2xl space-y-3.5"
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                                    Infrastruttura Territoriale
                                </span>
                                <h4 className="font-extrabold text-base text-[#17261E]">
                                    Nuovo Clean Stop
                                </h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStopModalOpen(false)}
                                className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-[#17261E] mb-1">
                                Nome del punto *
                            </label>
                            <input
                                type="text"
                                required
                                value={stopName}
                                onChange={(e) => setStopName(e.target.value)}
                                placeholder="Es. Fontana Piazza Umberto / Isola Ecologica"
                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-[#17261E] mb-1">
                                Tipologia
                            </label>
                            <select
                                value={stopType}
                                onChange={(e) => setStopType(e.target.value)}
                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold"
                            >
                                <option value="fontana_potabile">Fontana Acqua Potabile</option>
                                <option value="isola_ecologica">Isola Ecologica / Raccolta</option>
                                <option value="punto_ritiro_sacchi">Punto Deposito Sacchi Raid</option>
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                required
                                value={stopLat}
                                onChange={(e) => setStopLat(e.target.value)}
                                placeholder="Latitudine"
                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold"
                            />
                            <input
                                type="text"
                                required
                                value={stopLng}
                                onChange={(e) => setStopLng(e.target.value)}
                                placeholder="Longitudine"
                                className="w-full bg-white border border-[#E2DDD2] rounded-xl px-3 py-2 text-xs font-semibold"
                            />
                        </div>

                        {stopError && (
                            <p className="text-[11px] font-semibold text-[#D93848]">{stopError}</p>
                        )}

                        <button
                            type="submit"
                            disabled={savingStop}
                            className="w-full bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white font-extrabold text-xs py-3 rounded-2xl cursor-pointer transition"
                        >
                            {savingStop ? 'Salvataggio...' : 'Pubblica Clean Stop sulla Mappa'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}

export default RadarMap;