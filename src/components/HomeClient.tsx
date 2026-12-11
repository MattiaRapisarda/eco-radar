'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { Profile, TrashReport, CleanStop, CleanRaid } from '@/types/database';
import LandingPage from '@/components/LandingPage';
import BottomNav from '@/components/BottomNav';
import { Radar, Award } from 'lucide-react';

const RadarMap = dynamic(() => import('@/components/RadarMap').then((mod) => mod.default), {
    ssr: false,
    loading: () => (
        <div className="w-full h-[calc(100vh-64px)] bg-[#0B1310] flex items-center justify-center text-[#00E676] text-xs font-[family-name:var(--font-mono)]">
            INIZIALIZZAZIONE RADAR GPS...
        </div>
    ),
});

export default function HomeClient() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [dexCount, setDexCount] = useState(0);
    const [reports, setReports] = useState<TrashReport[]>([]);
    const [cleanStops, setCleanStops] = useState<CleanStop[]>([]);
    const [raids, setRaids] = useState<CleanRaid[]>([]);

    useEffect(() => {
        async function loadAppData() {
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) {
                setLoading(false);
                return;
            }

            const [profileRes, dexRes, reportsRes, stopsRes, raidsRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', user.id).single(),
                supabase.from('user_dex').select('species_id', { count: 'exact' }).eq('user_id', user.id),
                supabase
                    .from('reports')
                    .select('*, codex_species(*), profiles(nickname)')
                    .eq('status', 'open'),
                supabase.from('clean_stops').select('*'),
                supabase.from('clean_raids').select('*').eq('status', 'approved'),
            ]);

            if (profileRes.data) setProfile(profileRes.data);
            if (dexRes.count !== null) setDexCount(dexRes.count);
            if (reportsRes.data) setReports(reportsRes.data as TrashReport[]);
            if (stopsRes.data) setCleanStops(stopsRes.data as CleanStop[]);
            if (raidsRes.data) setRaids(raidsRes.data as CleanRaid[]);

            setLoading(false);
        }

        loadAppData();
    }, [supabase]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0B1310] flex items-center justify-center">
                <Radar className="w-8 h-8 text-[#00E676] animate-spin" />
            </div>
        );
    }

    if (!profile) {
        return <LandingPage />;
    }

    const level = Math.floor(profile.total_xp / 500) + 1;

    return (
        <div className="relative min-h-screen bg-[#0B1310]">
            <header className="fixed top-4 left-4 right-4 z-[900] pointer-events-none">
                <div className="max-w-md mx-auto bg-[#14221D]/90 backdrop-blur-md border border-[#233B32] rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-xl pointer-events-auto">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#00E676]/15 border border-[#00E676]/40 flex items-center justify-center text-[#00E676] font-bold text-xs font-[family-name:var(--font-mono)]">
                            L{level}
                        </div>
                        <div>
                            <p className="text-xs font-bold leading-none">{profile.nickname}</p>
                            <p className="text-[11px] text-[#00E676] font-[family-name:var(--font-mono)] mt-1">
                                {profile.total_xp} XP
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#0B1310] border border-[#233B32] px-3 py-1.5 rounded-xl">
                        <Award className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span className="text-xs font-bold font-[family-name:var(--font-mono)]">
                            {dexCount}/100
                        </span>
                    </div>
                </div>
            </header>

            <RadarMap reports={reports} cleanStops={cleanStops} raids={raids} />

            <BottomNav />
        </div>
    );
}