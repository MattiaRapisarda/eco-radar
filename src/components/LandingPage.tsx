'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Radar, ScanLine, BookOpen, Flag, Smartphone, ArrowRight, X, Share, PlusSquare } from 'lucide-react';

export default function LandingPage() {
    const [showInstallModal, setShowInstallModal] = useState(false);

    return (
        <div className="min-h-screen bg-[#0B1310] text-[#F0FDF4] flex flex-col justify-between p-5">
            {/* Header */}
            <header className="max-w-md mx-auto w-full flex items-center justify-between pt-2">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#00E676]/15 border border-[#00E676]/40 flex items-center justify-center text-[#00E676]">
                        <Radar className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-lg tracking-tight font-[family-name:var(--font-space)]">
                        ECO-RADAR
                    </span>
                </div>
                <Link
                    href="/login"
                    className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#14221D] border border-[#233B32] text-[#00E676] hover:border-[#00E676]/50 transition"
                >
                    Accedi
                </Link>
            </header>

            {/* Hero Section */}
            <main className="max-w-md mx-auto w-full my-8 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00E676]/10 border border-[#00E676]/30 text-[#00E676] text-xs font-[family-name:var(--font-mono)]">
                    <span className="w-2 h-2 rounded-full bg-[#00E676] animate-ping" />
                    <span>TERMINALE AMBIENTALE v1.0</span>
                </div>

                <h1 className="text-4xl font-bold leading-tight font-[family-name:var(--font-space)]">
                    ESPLORA. SCANSIONA.{' '}
                    <span className="text-[#00E676]">RIPULISCI IL TERRITORIO.</span>
                </h1>

                <p className="text-sm text-[#94A3B8] leading-relaxed">
                    Trasforma le tue passeggiate in un&apos;esplorazione sul campo: fotografa i rifiuti abbandonati con l&apos;AI, completa l&apos;Eco-Dex di 100 specie e organizza Clean Raid con la community.
                </p>

                {/* CTA Buttons */}
                <div className="space-y-3 pt-2">
                    <Link
                        href="/login"
                        className="w-full bg-[#00E676] hover:bg-[#00c865] text-[#0B1310] font-bold py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 transition shadow-[0_0_25px_rgba(0,230,118,0.3)]"
                    >
                        <span>APRI LA MAPPA &amp; INIZIA</span>
                        <ArrowRight className="w-4 h-4" />
                    </Link>

                    <button
                        type="button"
                        onClick={() => setShowInstallModal(true)}
                        className="w-full bg-[#14221D] hover:bg-[#1a2c25] border border-[#233B32] text-[#F0FDF4] font-semibold py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                        <Smartphone className="w-4 h-4 text-[#38BDF8]" />
                        <span>Installa su Schermata Home</span>
                    </button>
                </div>

                {/* 3 Feature Cards */}
                <div className="grid grid-cols-1 gap-3 pt-4">
                    <div className="bg-[#14221D]/90 border border-[#233B32] rounded-2xl p-4 flex items-start gap-3.5">
                        <div className="p-2.5 rounded-xl bg-[#00E676]/10 text-[#00E676] shrink-0">
                            <ScanLine className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sm font-[family-name:var(--font-space)]">
                                1. Scansiona con AI
                            </h3>
                            <p className="text-xs text-[#94A3B8] mt-0.5">
                                Inquadra il rifiuto: l&apos;AI lo classifica istantaneamente e lo segnala sulla mappa GPS.
                            </p>
                        </div>
                    </div>

                    <div className="bg-[#14221D]/90 border border-[#233B32] rounded-2xl p-4 flex items-start gap-3.5">
                        <div className="p-2.5 rounded-xl bg-[#38BDF8]/10 text-[#38BDF8] shrink-0">
                            <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sm font-[family-name:var(--font-space)]">
                                2. Colleziona 100 Specie
                            </h3>
                            <p className="text-xs text-[#94A3B8] mt-0.5">
                                Sblocca tutte le schede dell&apos;Eco-Dex, accumula esemplari (x1, x10) e sali di livello.
                            </p>
                        </div>
                    </div>

                    <div className="bg-[#14221D]/90 border border-[#233B32] rounded-2xl p-4 flex items-start gap-3.5">
                        <div className="p-2.5 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] shrink-0">
                            <Flag className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sm font-[family-name:var(--font-space)]">
                                3. Organizza Clean Raid
                            </h3>
                            <p className="text-xs text-[#94A3B8] mt-0.5">
                                Segnala accumuli critici, ottieni il via libera comunale e guadagna bonus XP di gruppo.
                            </p>
                        </div>
                    </div>
                </div>
            </main>

            <footer className="max-w-md mx-auto w-full text-center text-[11px] text-[#94A3B8] pb-2">
                Eco-Radar PWA • Citizen Science &amp; Cleanup
            </footer>

            {/* Modale Istruzioni Installazione PWA */}
            {showInstallModal && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-sm bg-[#14221D] border border-[#233B32] rounded-2xl p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-base font-[family-name:var(--font-space)]">
                                Installa Eco-Radar sul Telefono
                            </h3>
                            <button
                                onClick={() => setShowInstallModal(false)}
                                className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs text-[#94A3B8]">
                            <div className="p-3 rounded-xl bg-[#0B1310] border border-[#233B32] space-y-1.5">
                                <p className="font-bold text-[#F0FDF4]">Su iPhone (Safari):</p>
                                <p className="flex items-center gap-1.5">
                                    1. Tocca l&apos;icona <Share className="w-4 h-4 text-[#38BDF8] inline" /> <strong>Condividi</strong> in basso.
                                </p>
                                <p className="flex items-center gap-1.5">
                                    2. Scorri e seleziona <PlusSquare className="w-4 h-4 text-[#00E676] inline" /> <strong>Aggiungi alla schermata Home</strong>.
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#0B1310] border border-[#233B32] space-y-1.5">
                                <p className="font-bold text-[#F0FDF4]">Su Android (Chrome):</p>
                                <p>1. Tocca i tre puntini <strong>⋮</strong> in alto a destra.</p>
                                <p>2. Seleziona <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</p>
                            </div>
                        </div>

                        <button
                            onClick={() => setShowInstallModal(false)}
                            className="w-full py-2.5 rounded-xl bg-[#00E676] text-[#0B1310] font-bold text-xs cursor-pointer"
                        >
                            Ho capito
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}