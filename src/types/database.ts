export interface Profile {
    id: string;
    nickname: string | null;
    avatar_url?: string | null;
    xp?: number;
    streak_days?: number;
    last_activity_date?: string | null;
    eco_points?: number;
    role?: string;
    created_at?: string;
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

export interface TrashReport {
    id: string;
    user_id: string;
    species_id: string;
    lat: number;
    lng: number;
    photo_url: string;
    status: 'active' | 'cleaned' | string;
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
    stop_type: string;
    lat: number;
    lng: number;
}

export interface CleanRaid {
    id: string;
    title: string;
    municipality_name: string;
    lat: number;
    lng: number;
    status: string;
    event_date?: string | null;
    meeting_point?: string | null;
}