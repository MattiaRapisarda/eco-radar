'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { TrashReport, CleanStop, CleanRaid } from '@/types/database';
import { Navigation, Flag, X, Sparkles, Calendar, MapPin } from 'lucide-react';

interface RadarMapProps {
    reports: TrashReport[];
    cleanStops: CleanStop[];
    raids: CleanRaid[];
}

const createRadarIcon = (color: string, pulse = false) =>
    L.divIcon({
        className: 'custom-radar-marker',
        html: `
      <div style="position: relative; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">
        ${pulse ? `<div class="radar-ping" style="position: absolute; width: 24px; height: 24px; border-radius: 9999px; background: ${color};"></div>` : ''}
        <div style="width: 14px; height: 14px; border-radius: 9999px; background: ${color}; border: 2px solid #0B1310; box-shadow: 0 0 10px ${color};"></div>
      </div>
    `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
    });

const userIcon = createRadarIcon('#00E676', true);
const reportIcon = createRadarIcon('#FF5252', false);
const stopIcon = createRadarIcon('#38BDF8', false);
const raidIcon = createRadarIcon('#F59E0B', true);

function RecenterButton({ position }: { position: [number, number] | null }) {
    const map = useMap();
    if (!position) return null;

    return (
        <button
            type="button"
            onClick={() => map.flyTo(position, 15)}
            className="fixed bottom-24 right-4 z-[900] w-11 h-11 rounded-full bg-[#14221D]/90 backdrop-blur-md border border-[#233B32] text-[#00E676] flex items-center justify-center shadow-lg hover:border-[#00E676] transition cursor-pointer"
            title="Centra sulla mia posizione"
        >
            <Navigation className="w-5 h-5" />
        </button>
    );
}

export function RadarMap({ reports, cleanStops, raids }: RadarMapProps) {
    const [userPos, setUserPos] = useState<[number, number] | null>(null);
    const [selectedReport, setSelectedReport] = useState<TrashReport | null>(null);
    const [selectedRaid, setSelectedRaid] = useState<CleanRaid | null>(null);
    const [selectedStop, setSelectedStop] = useState<CleanStop | null>(null);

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

    const closeAllDrawers = () => {
        setSelectedReport(null);
        setSelectedRaid(null);
        setSelectedStop(null);
    };

    return (
        <div className="relative w-full h-[calc(100vh-64px)]">
            <MapContainer
                center={defaultCenter}
                zoom={11}
                zoomControl={false}
                className="w-full h-full z-0"
            >
                <TileLayer
                    attribution='&copy; Esri &copy; OpenStreetMap contributors'
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
                />

                {userPos && <Marker position={userPos} icon={userIcon} />}

                {reports.map((rep) => (
                    <Marker
                        key={rep.id}
                        position={[rep.lat, rep.lng]}
                        icon={reportIcon}
                        eventHandlers={{
                            click: () => {
                                closeAllDrawers();
                                setSelectedReport(rep);
                            },
                        }}
                    />
                ))}

                {cleanStops.map((stop) => (
                    <Marker
                        key={stop.id}
                        position={[stop.lat, stop.lng]}
                        icon={stopIcon}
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
                        icon={raidIcon}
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

            <div className="fixed bottom-24 left-4 z-[900] bg-[#14221D]/90 backdrop-blur-md border border-[#233B32] rounded-xl px-3 py-2 text-[10px] space-y-1">
                <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5252]" />
                    <span>Rifiuti ({reports.length})</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    <span>Clean Raid ({raids.length})</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                    <span>Clean Stop ({cleanStops.length})</span>
                </div>
            </div>

            {selectedReport && (
                <div className="fixed bottom-20 left-0 right-0 z-[950] px-4">
                    <div className="max-w-md mx-auto bg-[#14221D]/95 backdrop-blur-md border border-[#233B32] rounded-2xl p-4 shadow-2xl">
                        <div className="flex justify-between items-start gap-3">
                            <div className="flex gap-3">
                                <img
                                    src={selectedReport.photo_url}
                                    alt="Rifiuto segnalato"
                                    className="w-16 h-16 rounded-xl object-cover border border-[#233B32]"
                                />
                                <div>
                                    <span className="text-[10px] font-[family-name:var(--font-mono)] text-[#FF5252]">
                                        #{String(selectedReport.codex_species?.dex_number || 0).padStart(3, '0')} • SEGNALAZIONE ATTIVA
                                    </span>
                                    <h3 className="font-bold text-sm font-[family-name:var(--font-space)]">
                                        {selectedReport.codex_species?.name || selectedReport.species_id}
                                    </h3>
                                    <p className="text-xs text-[#94A3B8] mt-0.5">
                                        Segnalato da <strong className="text-[#F0FDF4]">{selectedReport.profiles?.nickname || 'Esploratore'}</strong>
                                    </p>
                                </div>
                            </div>
                            <button onClick={closeAllDrawers} className="text-[#94A3B8] hover:text-white cursor-pointer">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="mt-4 flex gap-2">
                            <Link
                                href={`/raids?lat=${selectedReport.lat}&lng=${selectedReport.lng}`}
                                className="flex-1 bg-[#00E676] text-[#0B1310] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
                            >
                                <Flag className="w-4 h-4" />
                                <span>Proponi Clean Raid qui</span>
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {selectedRaid && (
                <div className="fixed bottom-20 left-0 right-0 z-[950] px-4">
                    <div className="max-w-md mx-auto bg-[#14221D]/95 backdrop-blur-md border border-[#F59E0B]/50 rounded-2xl p-4 shadow-2xl space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <span className="text-[10px] font-[family-name:var(--font-mono)] text-[#F59E0B] flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" /> CLEAN RAID APPROVATO • {selectedRaid.municipality_name.toUpperCase()}
                                </span>
                                <h3 className="font-bold text-base font-[family-name:var(--font-space)] mt-0.5">
                                    {selectedRaid.title}
                                </h3>
                            </div>
                            <button onClick={closeAllDrawers} className="text-[#94A3B8] hover:text-white cursor-pointer">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="text-xs text-[#94A3B8] space-y-1">
                            {selectedRaid.event_date && (
                                <p className="flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#00E676]" />
                                    <span>{new Date(selectedRaid.event_date).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                                </p>
                            )}
                            {selectedRaid.meeting_point && (
                                <p className="flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" />
                                    <span>Ritrovo: {selectedRaid.meeting_point}</span>
                                </p>
                            )}
                        </div>

                        <Link
                            href="/raids"
                            className="block w-full text-center bg-[#F59E0B] text-[#0B1310] font-bold text-xs py-2.5 rounded-xl"
                        >
                            Vai all&apos;evento &amp; Partecipa
                        </Link>
                    </div>
                </div>
            )}

            {selectedStop && (
                <div className="fixed bottom-20 left-0 right-0 z-[950] px-4">
                    <div className="max-w-md mx-auto bg-[#14221D]/95 backdrop-blur-md border border-[#38BDF8]/50 rounded-2xl p-4 shadow-2xl flex justify-between items-center">
                        <div>
                            <span className="text-[10px] font-[family-name:var(--font-mono)] text-[#38BDF8] uppercase">
                                CLEAN STOP • {selectedStop.stop_type.replace('_', ' ')}
                            </span>
                            <h3 className="font-bold text-sm font-[family-name:var(--font-space)]">{selectedStop.name}</h3>
                        </div>
                        <button onClick={closeAllDrawers} className="text-[#94A3B8] hover:text-white cursor-pointer">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default RadarMap;