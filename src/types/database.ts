export type Rarity = 'Comune' | 'Non Comune' | 'Raro' | 'Epico' | 'Leggendario';

export interface Profile {
    id: string;
    nickname: string;
    email: string;
    total_xp: number;
    role: 'user' | 'admin';
    created_at: string;
}

export interface CodexSpecies {
    dex_number: number;
    species_id: string;
    category: string;
    name: string;
    rarity: Rarity;
    xp_report: number;
    triggers_raid: boolean;
    hint: string;
    description: string;
}

export interface UserDexEntry {
    user_id: string;
    species_id: string;
    found_count: number;
    last_photo_url: string | null;
    first_found_at: string;
    last_found_at: string;
}

export interface CleanStop {
    id: string;
    name: string;
    stop_type: 'fontanella' | 'isola_ecologica' | 'cestini' | 'partner';
    lat: number;
    lng: number;
    created_at: string;
}

export interface TrashReport {
    id: string;
    user_id: string;
    species_id: string;
    lat: number;
    lng: number;
    photo_url: string;
    status: 'open' | 'cleaned';
    created_at: string;
    codex_species?: CodexSpecies;
    profiles?: { nickname: string };
}

export interface CleanRaid {
    id: string;
    creator_id: string;
    municipality_name: string;
    title: string;
    description: string | null;
    lat: number;
    lng: number;
    event_date: string | null;
    meeting_point: string | null;
    status: 'pending_municipality' | 'approved' | 'completed' | 'rejected';
    bags_collected: number;
    summary_photo_url: string | null;
    created_at: string;
    profiles?: { nickname: string };
    raid_participants?: { user_id: string; xp_earned: number }[];
}