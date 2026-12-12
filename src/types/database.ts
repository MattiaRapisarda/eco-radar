export interface Profile {
    id: string;
    nickname: string;
    email: string;
    total_xp: number;
    role?: string;
    created_at?: string;
    streak_days: number;
    last_activity_date: string | null;
}

export interface CodexSpecies {
    dex_number: number;
    species_id: string;
    category: string;
    name: string;
    rarity: string;
    xp_report: number;
    triggers_raid: boolean;
    hint: string;
    description: string;
    base_xp?: number | null;
    hazard_level?: number | null;
}

export interface UserDexEntry {
    user_id: string;
    species_id: string;
    found_count: number;
    last_photo_url: string | null;
    first_found_at: string;
    last_found_at: string;
}

export interface TrashReport {
    id: string;
    user_id: string;
    species_id: string;
    lat: number;
    lng: number;
    photo_url: string;
    status: 'open' | 'cleaned' | string;
    created_at?: string;
    cleaned_at?: string | null;
    cleaned_by?: string | null;
    cleaned_photo_url?: string | null;
    codex_species?: CodexSpecies;
    profiles?: {
        nickname: string | null;
    };
}

export interface CleanStop {
    id: string;
    name: string;
    stop_type: string | null;
    lat: number;
    lng: number;
}

export interface CleanRaid {
    id: string;
    creator_id: string;
    municipality_name: string;
    title: string;
    description?: string | null;
    lat: number;
    lng: number;
    status: string;
    event_date?: string | null;
    meeting_point?: string | null;
    bags_collected?: number;
    summary_photo_url?: string | null;
}