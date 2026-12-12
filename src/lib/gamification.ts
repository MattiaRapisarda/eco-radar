export interface LevelInfo {
    level: number;
    rankTitle: string;
    currentXp: number;
    currentLevelFloorXp: number;
    nextLevelXp: number;
    xpNeededForNext: number;
    progressPercentage: number;
}

export interface UserStats {
    unlockedCount: number;
    reportsCount: number;
    raidsCount: number;
    streakDays: number;
}

export interface BadgeDefinition {
    id: string;
    name: string;
    category: 'Eco-Dex' | 'Territorio' | 'Clean Raid' | 'Streak';
    requirement: string;
    icon: string;
    isUnlocked: (stats: UserStats) => boolean;
}

export interface EvaluatedBadge extends Omit<BadgeDefinition, 'isUnlocked'> {
    unlocked: boolean;
}

const LEVEL_THRESHOLDS = [
    { level: 1, minXp: 0, title: 'Ricognitore Novizio' },
    { level: 2, minXp: 250, title: 'Esploratore di Sentieri' },
    { level: 3, minXp: 750, title: 'Sentinella Ambientale' },
    { level: 4, minXp: 1300, title: 'Ricercatore sul Campo' },
    { level: 5, minXp: 2000, title: 'Custode della Natura' },
    { level: 6, minXp: 2900, title: 'Rilevatore Esperto' },
    { level: 7, minXp: 3900, title: 'Difensore della Natura' },
    { level: 8, minXp: 5000, title: 'Naturalista Esperto' },
    { level: 9, minXp: 6500, title: 'Caposquadra Territoriale' },
    { level: 10, minXp: 8200, title: 'Maestro Ecologista' },
    { level: 11, minXp: 10000, title: 'Leggenda della Macchia' },
    { level: 12, minXp: 12000, title: 'Guardiano del Territorio' },
];

export const BADGES_CATALOG: BadgeDefinition[] = [
    {
        id: 'first-scan',
        name: 'Primo Rilievo',
        category: 'Eco-Dex',
        requirement: 'Cataloga 1 specie',
        icon: '🌿',
        isUnlocked: (s) => s.unlockedCount >= 1,
    },
    {
        id: 'collector-10',
        name: 'Naturalista',
        category: 'Eco-Dex',
        requirement: '10 specie Eco-Dex',
        icon: '🧭',
        isUnlocked: (s) => s.unlockedCount >= 10,
    },
    {
        id: 'guardian-25',
        name: 'Custode Senior',
        category: 'Eco-Dex',
        requirement: '25 specie Eco-Dex',
        icon: '🏅',
        isUnlocked: (s) => s.unlockedCount >= 25,
    },
    {
        id: 'taxonomist-50',
        name: 'Tassonomista',
        category: 'Eco-Dex',
        requirement: '50 specie Eco-Dex',
        icon: '📚',
        isUnlocked: (s) => s.unlockedCount >= 50,
    },
    {
        id: 'reporter-5',
        name: 'Sentinella',
        category: 'Territorio',
        requirement: '5 segnalazioni attive',
        icon: '📍',
        isUnlocked: (s) => s.reportsCount >= 5,
    },
    {
        id: 'hawkeye-20',
        name: 'Occhio di Falco',
        category: 'Territorio',
        requirement: '20 segnalazioni attive',
        icon: '🦅',
        isUnlocked: (s) => s.reportsCount >= 20,
    },
    {
        id: 'raid-hero',
        name: 'Squadra Pulizia',
        category: 'Clean Raid',
        requirement: 'Partecipa a 1 Clean Raid',
        icon: '🏕️',
        isUnlocked: (s) => s.raidsCount >= 1,
    },
    {
        id: 'dirty-hands-5',
        name: 'Mani sporche',
        category: 'Clean Raid',
        requirement: 'Completa 5 Clean Raid',
        icon: '🧤',
        isUnlocked: (s) => s.raidsCount >= 5,
    },
    {
        id: 'streak-7',
        name: 'Costanza',
        category: 'Streak',
        requirement: '7 giorni di attività',
        icon: '🔥',
        isUnlocked: (s) => s.streakDays >= 7,
    },
];

export function calculateLevelInfo(xp: number): LevelInfo {
    const safeXp = Math.max(0, xp);
    let current = LEVEL_THRESHOLDS[0];
    let next = LEVEL_THRESHOLDS[1];

    for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
        if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
            current = LEVEL_THRESHOLDS[i];
            next = LEVEL_THRESHOLDS[i + 1] || {
                level: current.level + 1,
                minXp: current.minXp + 2500,
                title: current.title,
            };
        }
    }

    const span = next.minXp - current.minXp;
    const earnedInLevel = safeXp - current.minXp;
    const progressPercentage = Math.min(100, Math.max(0, Math.round((earnedInLevel / span) * 100)));

    return {
        level: current.level,
        rankTitle: current.title,
        currentXp: safeXp,
        currentLevelFloorXp: current.minXp,
        nextLevelXp: next.minXp,
        xpNeededForNext: Math.max(0, next.minXp - safeXp),
        progressPercentage,
    };
}

export function calculateEarnedXp(baseXp: number, isFirstDiscovery = false): number {
    return isFirstDiscovery ? baseXp + 100 : baseXp;
}

export function getUserBadges(stats: UserStats): EvaluatedBadge[] {
    return BADGES_CATALOG.map(({ isUnlocked, ...badge }) => ({
        ...badge,
        unlocked: isUnlocked(stats),
    }));
}

function getItalianDateStrings(now: Date = new Date()) {
    const formatLocalDate = (d: Date) =>
        d.toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

    const todayStr = formatLocalDate(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = formatLocalDate(yesterday);

    return { todayStr, yesterdayStr };
}

export function getEffectiveStreak(
    storedStreak: number | null | undefined,
    lastActivityDate: string | null | undefined,
    now: Date = new Date()
): number {
    const safeStreak = Math.max(0, storedStreak ?? 0);
    if (!lastActivityDate || safeStreak === 0) return 0;

    const { todayStr, yesterdayStr } = getItalianDateStrings(now);
    if (lastActivityDate === todayStr || lastActivityDate === yesterdayStr) {
        return safeStreak;
    }

    return 0;
}

export function computeUpdatedStreak(
    currentStreak: number | null | undefined,
    lastActivityDate: string | null | undefined,
    now: Date = new Date()
): { streak_days: number; last_activity_date: string } {
    const { todayStr, yesterdayStr } = getItalianDateStrings(now);
    const safeStreak = Math.max(0, currentStreak ?? 0);

    if (!lastActivityDate) {
        return { streak_days: 1, last_activity_date: todayStr };
    }

    if (lastActivityDate === todayStr) {
        return {
            streak_days: Math.max(1, safeStreak),
            last_activity_date: todayStr,
        };
    }

    if (lastActivityDate === yesterdayStr) {
        return {
            streak_days: safeStreak + 1,
            last_activity_date: todayStr,
        };
    }

    return { streak_days: 1, last_activity_date: todayStr };
}