'use client';

import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { TrashReport } from '@/types/database';
import { AlertTriangle, Camera, Check, LocateFixed, Maximize2, X } from 'lucide-react';

interface RaidLocationPickerProps {
    initialReportId?: string;
    initialRadius?: number;
    openReports: TrashReport[];
    onConfirm: (selection: {
        primaryReport: TrashReport;
        radiusMeters: number;
        linkedReportIds: string[];
    }) => void;
    onClose: () => void;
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

const createReportMarkerIcon = (isPrimary: boolean, isInsideZone: boolean) =>
    L.divIcon({
        className: 'custom-expedition-pin',
        html: isPrimary
            ? `
        <div style="display: flex; flex-direction: column; align-items: center; transform: translate(-24px, -44px);">
          <div style="background: #1E6F46; color: #FFFFFF; border: 2px solid #FFFFFF; border-radius: 9999px; padding: 4px 10px; font-size: 10px; font-weight: 800; white-space: nowrap; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
            🎯 Epicentro Raid
          </div>
          <div style="width: 14px; height: 14px; border-radius: 9999px; background: #1E6F46; border: 2.5px solid #FFFFFF; margin-top: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.4);"></div>
        </div>
      `
            : `
        <div style="width: ${isInsideZone ? '18px' : '15px'}; height: ${isInsideZone ? '18px' : '15px'
            }; border-radius: 9999px; background: ${isInsideZone ? '#D97706' : '#D93848'
            }; border: 2.5px solid #FFFFFF; box-shadow: 0 2px 8px rgba(0,0,0,0.4);"></div>
      `,
        iconSize: isPrimary ? [48, 46] : [18, 18],
        iconAnchor: isPrimary ? [24, 44] : [9, 9],
    });

function CenterUpdater({ center }: { center: [number, number] }) {
    const map = useMap();
    useEffect(() => {
        map.setView(center, map.getZoom());
    }, [center, map]);
    return null;
}

export default function RaidLocationPicker({
    initialReportId,
    initialRadius = 200,
    openReports,
    onConfirm,
    onClose,
}: RaidLocationPickerProps) {
    const [isMounted, setIsMounted] = useState(false);
    const [selectedReportId, setSelectedReportId] = useState<string | null>(
        initialReportId && openReports.some((r) => r.id === initialReportId)
            ? initialReportId
            : openReports[0]?.id ?? null
    );
    const [radiusMeters, setRadiusMeters] = useState<number>(initialRadius);

    const primaryReport = useMemo(
        () => openReports.find((r) => r.id === selectedReportId) ?? null,
        [openReports, selectedReportId]
    );

    const [mapCenter, setMapCenter] = useState<[number, number]>(
        primaryReport
            ? [primaryReport.lat, primaryReport.lng]
            : openReports.length > 0
                ? [openReports[0].lat, openReports[0].lng]
                : [37.82, 15.23]
    );

    useEffect(() => {
        setIsMounted(true);
    }, []);

    // Calcola tutte le segnalazioni aperte che ricadono nel raggio dell'area vasta
    const reportsInsideArea = useMemo(() => {
        if (!primaryReport) return [];
        return openReports.filter(
            (rep) =>
                getDistanceMeters(primaryReport.lat, primaryReport.lng, rep.lat, rep.lng) <=
                radiusMeters
        );
    }, [primaryReport, openReports, radiusMeters]);

    const insideIdsSet = useMemo(
        () => new Set(reportsInsideArea.map((r) => r.id)),
        [reportsInsideArea]
    );

    const handleLocateMe = () => {
        if (!('geolocation' in navigator)) return;
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setMapCenter([pos.coords.latitude, pos.coords.longitude]);
            },
            () => { },
            { enableHighAccuracy: true }
        );
    };

    if (!isMounted) return null;

    return (
        <div
            className="fixed inset-0 z-60 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#FAF8F3] border border-[#E2DDD2] rounded-3xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col"
            >
                {/* Header */}
                <div className="px-4 py-3 border-b border-[#E2DDD2] flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E6F46]">
                            Perimetro di Intervento
                        </span>
                        <h4 className="text-sm font-extrabold text-[#17261E]">
                            Seleziona il rifiuto e l&apos;ampiezza dell&apos;area
                        </h4>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-7 h-7 rounded-full bg-[#F3EFE6] text-[#5C6B63] flex items-center justify-center cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {openReports.length === 0 ? (
                    <div className="p-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-[#FEE2E2] text-[#D93848] flex items-center justify-center mx-auto">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <h5 className="text-sm font-extrabold text-[#17261E]">
                            Nessuna segnalazione aperta disponibile
                        </h5>
                        <p className="text-xs text-[#5C6B63] leading-relaxed">
                            Per organizzare un Clean Raid deve essere presente almeno una segnalazione di
                            rifiuti attiva sul territorio. Scansiona prima un reperto sul campo.
                        </p>
                        <Link
                            href="/scan"
                            className="inline-flex items-center gap-1.5 bg-[#1E6F46] text-white text-xs font-extrabold px-4 py-2.5 rounded-2xl"
                        >
                            <Camera className="w-4 h-4" />
                            <span>Vai allo Scanner AI</span>
                        </Link>
                    </div>
                ) : (
                    <>
                        {/* Mappa con segnalazioni e cerchio area vasta */}
                        <div className="relative w-full h-72">
                            <MapContainer
                                center={mapCenter}
                                zoom={14}
                                zoomControl={false}
                                className="w-full h-full z-0"
                            >
                                <TileLayer
                                    attribution="&copy; Esri"
                                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                                />
                                <TileLayer
                                    attribution="&copy; Esri"
                                    url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                                />

                                {/* Cerchio area vasta selezionata */}
                                {primaryReport && (
                                    <Circle
                                        center={[primaryReport.lat, primaryReport.lng]}
                                        radius={radiusMeters}
                                        pathOptions={{
                                            color: '#1E6F46',
                                            weight: 2,
                                            fillColor: '#1E6F46',
                                            fillOpacity: 0.22,
                                        }}
                                    />
                                )}

                                {/* Pin dei rifiuti aperti cliccabili */}
                                {openReports.map((rep) => {
                                    const isPrimary = rep.id === primaryReport?.id;
                                    const isInside = insideIdsSet.has(rep.id);
                                    return (
                                        <Marker
                                            key={rep.id}
                                            position={[rep.lat, rep.lng]}
                                            icon={createReportMarkerIcon(isPrimary, isInside)}
                                            eventHandlers={{
                                                click: () => {
                                                    setSelectedReportId(rep.id);
                                                    setMapCenter([rep.lat, rep.lng]);
                                                },
                                            }}
                                        />
                                    );
                                })}

                                <CenterUpdater center={mapCenter} />
                            </MapContainer>

                            <button
                                type="button"
                                onClick={handleLocateMe}
                                className="absolute bottom-3 right-3 z-900 w-9 h-9 rounded-full bg-[#FAF8F3]/95 border border-[#E2DDD2] text-[#17261E] flex items-center justify-center shadow-md hover:border-[#1E6F46] cursor-pointer"
                                title="Centra sulla mia posizione"
                            >
                                <LocateFixed className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Slider Estensione Area Vasta + Riepilogo */}
                        <div className="p-4 space-y-3 bg-[#FAF8F3] border-t border-[#E2DDD2]">
                            <div>
                                <div className="flex items-center justify-between text-xs font-extrabold text-[#17261E] mb-1">
                                    <span className="inline-flex items-center gap-1.5">
                                        <Maximize2 className="w-3.5 h-3.5 text-[#1E6F46]" />
                                        Raggio area di bonifica
                                    </span>
                                    <span className="text-[#1E6F46]">
                                        {radiusMeters >= 1000
                                            ? `${(radiusMeters / 1000).toFixed(1)} km`
                                            : `${radiusMeters} m`}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={50}
                                    max={1000}
                                    step={50}
                                    value={radiusMeters}
                                    onChange={(e) => setRadiusMeters(Number(e.target.value))}
                                    className="w-full accent-[#1E6F46] cursor-pointer"
                                />
                                <div className="flex justify-between text-[10px] font-semibold text-[#5C6B63]">
                                    <span>50m (Punto)</span>
                                    <span>500m (Settore)</span>
                                    <span>1 km (Area vasta)</span>
                                </div>
                            </div>

                            {primaryReport && (
                                <div className="bg-white border border-[#E2DDD2] rounded-2xl p-2.5 flex items-center justify-between text-[11px]">
                                    <div className="truncate pr-2">
                                        <div className="font-extrabold text-[#17261E] truncate">
                                            Epicentro:{' '}
                                            {primaryReport.codex_species?.name || primaryReport.species_id}
                                        </div>
                                        <div className="text-[10px] text-[#5C6B63]">
                                            Segnalazioni incluse nel perimetro:{' '}
                                            <strong className="text-[#D97706]">
                                                {reportsInsideArea.length}
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={!primaryReport}
                                onClick={() => {
                                    if (!primaryReport) return;
                                    onConfirm({
                                        primaryReport,
                                        radiusMeters,
                                        linkedReportIds: reportsInsideArea.map((r) => r.id),
                                    });
                                }}
                                className="w-full bg-[#1E6F46] hover:bg-[#175736] disabled:opacity-40 text-white font-extrabold text-xs py-3 rounded-2xl flex items-center justify-center gap-1.5 cursor-pointer transition"
                            >
                                <Check className="w-4 h-4" />
                                <span>
                                    Conferma Area ({reportsInsideArea.length}{' '}
                                    {reportsInsideArea.length === 1 ? 'segnalazione' : 'segnalazioni'})
                                </span>
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}