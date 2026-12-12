'use client';

import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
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
} from 'lucide-react';

interface RadarMapProps {
    reports: TrashReport[];
    cleanStops: CleanStop[];
    raids: CleanRaid[];
    onReportCleaned?: (reportId: string, cleanedPhotoUrl?: string) => void;
}

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
        Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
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

const createReportPillIcon = (dexNum: number, name: string, xp = 50) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -44px);">
        <div style="background: #D93848; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.85); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">🗑️</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 11px; font-weight: 700;">#${String(dexNum).padStart(3, '0')} • ${name}</div>
            <div style="font-size: 9.5px; opacity: 0.9; font-weight: 600;">(+${xp} XP)</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #D93848; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [160, 50],
        iconAnchor: [14, 46],
    });

const createCleanedPillIcon = (name: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-12px, -36px);">
        <div style="background: #1E6F46; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 9999px; padding: 4px 9px; box-shadow: 0 3px 10px rgba(0,0,0,0.24); white-space: nowrap; display: flex; align-items: center; gap: 4px;">
          <span style="font-size: 11px;">✅</span>
          <span style="font-size: 10px; font-weight: 700;">Bonificata • ${name}</span>
        </div>
        <div style="width: 9px; height: 9px; border-radius: 9999px; background: #1E6F46; border: 2px solid #FFFFFF; margin-left: 8px; margin-top: 2px;"></div>
      </div>
    `,
        iconSize: [145, 42],
        iconAnchor: [12, 38],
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

const createRaidPillIcon = (title: string) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: `
      <div style="display: inline-flex; flex-direction: column; align-items: flex-start; transform: translate(-14px, -44px);">
        <div style="background: #D97706; color: #FFFFFF; border: 1.5px solid rgba(255,255,255,0.9); border-radius: 12px; padding: 5px 10px; box-shadow: 0 4px 12px rgba(0,0,0,0.28); white-space: nowrap; display: flex; align-items: center; gap: 6px;">
          <span style="font-size: 13px;">🚩</span>
          <div style="line-height: 1.15;">
            <div style="font-size: 11px; font-weight: 700;">Clean Raid</div>
            <div style="font-size: 9.5px; opacity: 0.92;">${title}</div>
          </div>
        </div>
        <div style="width: 10px; height: 10px; border-radius: 9999px; background: #D97706; border: 2px solid #FFFFFF; margin-left: 9px; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
      </div>
    `,
        iconSize: [160, 50],
        iconAnchor: [14, 46],
    });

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
    reports,
    cleanStops,
    raids,
    onReportCleaned,
}: RadarMapProps) {
    const cameraInputRef = useRef<HTMLInputElement | null>(null);

    const [userPos, setUserPos] = useState<[number, number] | null>(null);
    const [selectedReport, setSelectedReport] = useState<TrashReport | null>(null);
    const [selectedRaid, setSelectedRaid] = useState<CleanRaid | null>(null);
    const [selectedStop, setSelectedStop] = useState<CleanStop | null>(null);

    // Filtro visibilità aree bonificate
    const [showCleaned, setShowCleaned] = useState(true);

    // Stato modale verifica live (Fotocamera + GPS)
    const [cleanModalOpen, setCleanModalOpen] = useState(false);
    const [capturedFile, setCapturedFile] = useState<File | null>(null);
    const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
    const [liveGps, setLiveGps] = useState<[number, number] | null>(null);
    const [gpsLoading, setGpsLoading] = useState(false);
    const [submittingClean, setSubmittingClean] = useState(false);
    const [cleanError, setCleanError] = useState<string | null>(null);

    useEffect(() => {
        if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    setUserPos([pos.coords.latitude, pos.coords.longitude]);
                },
                () => { },
                { enableHighAccuracy: true }
            );
        }
    }, []);

    const defaultCenter: [number, number] = userPos || [37.75, 15.22];

    const activeReports = reports.filter((r) => r.status === 'active');
    const cleanedReports = reports.filter((r) => r.status === 'cleaned');
    const visibleReports = showCleaned ? reports : activeReports;

    const closeAllDrawers = () => {
        setSelectedReport(null);
        setSelectedRaid(null);
        setSelectedStop(null);
        setCleanModalOpen(false);
    };

    const openCleanVerification = () => {
        setCapturedFile(null);
        setCapturedPreview(null);
        setCleanError(null);
        setCleanModalOpen(true);
        refreshLiveGps();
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
                const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
                setLiveGps(coords);
                setUserPos(coords);
                setGpsLoading(false);
            },
            () => {
                setGpsLoading(false);
                setCleanError('Impossibile rilevare il GPS. Attiva la posizione sul dispositivo.');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCapturedFile(file);
        setCapturedPreview(URL.createObjectURL(file));
        setCleanError(null);
        // Aggiorna anche la posizione GPS nell'istante dello scatto
        refreshLiveGps();
    };

    const handleConfirmClean = async () => {
        if (!selectedReport || !capturedFile || !liveGps) return;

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

    const distanceToTarget =
        selectedReport && liveGps
            ? Math.round(getDistanceMeters(selectedReport.lat, selectedReport.lng, liveGps[0], liveGps[1]))
            : null;

    const isWithinRange = distanceToTarget !== null && distanceToTarget <= 60;

    return (
        <div className="relative w-full h-[calc(100vh-64px)]">
            <MapContainer
                center={defaultCenter}
                zoom={12}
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

                {userPos && <Marker position={userPos} icon={userCompassIcon} />}

                {visibleReports.map((rep) => {
                    const isCleaned = rep.status === 'cleaned';
                    const speciesName = rep.codex_species?.name || rep.species_id;

                    return (
                        <Marker
                            key={rep.id}
                            position={[rep.lat, rep.lng]}
                            icon={
                                isCleaned
                                    ? createCleanedPillIcon(speciesName)
                                    : createReportPillIcon(
                                        rep.codex_species?.dex_number || 0,
                                        speciesName,
                                        rep.codex_species?.base_xp ?? 50
                                    )
                            }
                            eventHandlers={{
                                click: () => {
                                    closeAllDrawers();
                                    setSelectedReport(rep);
                                },
                            }}
                        />
                    );
                })}

                {cleanStops.map((stop) => (
                    <Marker
                        key={stop.id}
                        position={[stop.lat, stop.lng]}
                        icon={createStopPillIcon(stop.name)}
                        eventHandlers={{
                            click: () => {
                                closeAllDrawers();
                                setSelectedStop(stop);
                            },
                        }}
                    />
                ))}

                {raids.map((raid) => (
                    <Marker
                        key={raid.id}
                        position={[raid.lat, raid.lng]}
                        icon={createRaidPillIcon(raid.title)}
                        eventHandlers={{
                            click: () => {
                                closeAllDrawers();
                                setSelectedRaid(raid);
                            },
                        }}
                    />
                ))}

                <RecenterButton position={userPos} />
            </MapContainer>

            {/* Legenda interattiva con filtro Bonificate */}
            {!selectedReport && !selectedRaid && !selectedStop && (
                <div className="fixed bottom-24 left-4 z-900 bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E2DDD2] rounded-2xl px-3.5 py-2.5 text-[11px] font-medium text-[#17261E] shadow-md space-y-1.5">
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D93848]" />
                        <span>Da bonificare ({activeReports.length})</span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowCleaned(!showCleaned)}
                        className="flex items-center justify-between gap-2 w-full text-left hover:text-[#1E6F46] transition cursor-pointer"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${showCleaned ? 'bg-[#1E6F46]' : 'bg-[#E2DDD2]'
                                    }`}
                            />
                            <span className={showCleaned ? '' : 'line-through opacity-60'}>
                                Bonificate ({cleanedReports.length})
                            </span>
                        </span>
                        {showCleaned ? (
                            <Eye className="w-3 h-3 text-[#1E6F46]" />
                        ) : (
                            <EyeOff className="w-3 h-3 text-[#5C6B63]" />
                        )}
                    </button>

                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                        <span>Clean Raid ({raids.length})</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                        <span>Clean Stop ({cleanStops.length})</span>
                    </div>
                </div>
            )}

            {/* Scheda Segnalazione (Attiva o Bonificata) */}
            {selectedReport && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] space-y-3">
                        <div className="flex items-center justify-between">
                            {selectedReport.status === 'cleaned' ? (
                                <span className="inline-flex items-center gap-1.5 bg-[#E6F4EC] border border-[#1E6F46]/30 text-[#1E6F46] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Area Bonificata • Risolta
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 bg-[#F3EFE6] border border-[#E2DDD2] text-[#17261E] text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                                    <Sparkles className="w-3 h-3 text-[#D93848]" />
                                    Missione Attiva • Segnalazione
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
                            {selectedReport.status === 'cleaned' && selectedReport.cleaned_photo_url ? (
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
                                    className={`text-[11px] font-bold uppercase tracking-wide ${selectedReport.status === 'cleaned' ? 'text-[#1E6F46]' : 'text-[#D93848]'
                                        }`}
                                >
                                    #{String(selectedReport.codex_species?.dex_number || 0).padStart(3, '0')} •{' '}
                                    {selectedReport.codex_species?.category || 'Rifiuto'}
                                </div>
                                <h3 className="font-extrabold text-base text-[#17261E] truncate">
                                    {selectedReport.codex_species?.name || selectedReport.species_id}
                                </h3>
                                <p className="text-xs text-[#5C6B63] mt-0.5">
                                    Segnalato da{' '}
                                    <strong className="text-[#17261E]">
                                        {selectedReport.profiles?.nickname || 'Esploratore'}
                                    </strong>
                                </p>
                                {selectedReport.cleaned_at && (
                                    <p className="text-[11px] font-semibold text-[#1E6F46] mt-1">
                                        Ripulita il{' '}
                                        {new Date(selectedReport.cleaned_at).toLocaleDateString('it-IT')}
                                    </p>
                                )}
                            </div>
                        </div>

                        {selectedReport.status === 'active' ? (
                            <>
                                <div className="bg-[#FDE68A]/65 border border-[#F59E0B]/40 rounded-xl px-3 py-2 flex items-center justify-center gap-2 text-xs font-bold text-[#78350F]">
                                    <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                                    <span>Bonifica verificata: +100 XP • +20 Eco-Punti</span>
                                </div>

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
                                            href={`/raids?lat=${selectedReport.lat}&lng=${selectedReport.lng}`}
                                            className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
                                        >
                                            <Flag className="w-3.5 h-3.5 text-[#D97706]" />
                                            <span>Clean Raid</span>
                                        </Link>

                                        <a
                                            href={`https://www.google.com/maps/dir/?api=1&destination=${selectedReport.lat},${selectedReport.lng}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="bg-white hover:bg-[#F3EFE6] text-[#17261E] border border-[#E2DDD2] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
                                        >
                                            <Footprints className="w-3.5 h-3.5 text-[#1E6F46]" />
                                            <span>Sentiero</span>
                                        </a>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="bg-[#E6F4EC] border border-[#1E6F46]/25 rounded-xl px-3 py-2.5 text-center text-xs font-bold text-[#1E6F46]">
                                Area bonificata e verificata con fotocamera e GPS.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modale Verifica Sicurezza: Solo Fotocamera dal vivo + GPS */}
            {cleanModalOpen && selectedReport && (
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

                        {/* Stato Posizione GPS */}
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
                                        <span className="font-bold">
                                            Distanza dal punto: {distanceToTarget}m{' '}
                                            {isWithinRange ? '(Nel raggio valido)' : '(Max 60m)'}
                                        </span>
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

                        {/* Scatto Fotocamera dal vivo (bloccato su capture="environment") */}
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
                                    <div className="text-xs font-extrabold">Apri Fotocamera dal Vivo</div>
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

            {/* Scheda Clean Raid */}
            {selectedRaid && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#D97706]/50 rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <span className="inline-flex items-center gap-1 bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                                    Clean Raid Approvato • {selectedRaid.municipality_name}
                                </span>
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

                        <div className="bg-white border border-[#E2DDD2] rounded-2xl p-3 text-xs text-[#5C6B63] space-y-1.5">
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
                        </div>

                        <Link
                            href="/raids"
                            className="block w-full text-center bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-xs py-3 rounded-xl transition"
                        >
                            Vai alla Missione &amp; Partecipa
                        </Link>
                    </div>
                </div>
            )}

            {/* Scheda Clean Stop */}
            {selectedStop && (
                <div className="fixed bottom-20 left-0 right-0 z-950 px-3">
                    <div className="max-w-md mx-auto bg-[#FAF8F3] border border-[#0284C7]/40 rounded-3xl p-4 shadow-[0_12px_32px_rgba(23,38,30,0.22)] flex justify-between items-center">
                        <div>
                            <span className="text-[10px] font-bold text-[#0284C7] uppercase tracking-wider">
                                Clean Stop • {selectedStop.stop_type.replace('_', ' ')}
                            </span>
                            <h3 className="font-extrabold text-sm text-[#17261E] mt-0.5">{selectedStop.name}</h3>
                        </div>
                        <button
                            onClick={closeAllDrawers}
                            className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default RadarMap;