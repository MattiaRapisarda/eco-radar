import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { computeUpdatedStreak } from '@/lib/gamification';

const MAX_DISTANCE_METERS = 60;
const STORAGE_BUCKET = 'reports';

function calculateDistanceMeters(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const R = 6371e3; // Raggio terrestre in metri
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

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Devi accedere per registrare una bonifica.' }, { status: 401 });
        }

        const formData = await request.formData();
        const reportId = formData.get('reportId') as string | null;
        const latRaw = formData.get('lat') as string | null;
        const lngRaw = formData.get('lng') as string | null;
        const photo = formData.get('photo') as File | null;

        if (!reportId || !latRaw || !lngRaw || !photo) {
            return NextResponse.json(
                { error: 'Foto dal vivo e posizione GPS sono obbligatorie.' },
                { status: 400 }
            );
        }

        const userLat = parseFloat(latRaw);
        const userLng = parseFloat(lngRaw);

        if (Number.isNaN(userLat) || Number.isNaN(userLng)) {
            return NextResponse.json({ error: 'Coordinate GPS non valide.' }, { status: 400 });
        }

        // 1. Recupera la segnalazione originale
        const { data: report, error: reportError } = await supabase
            .from('trash_reports')
            .select('id, lat, lng, status')
            .eq('id', reportId)
            .single();

        if (reportError || !report) {
            return NextResponse.json({ error: 'Segnalazione non trovata.' }, { status: 404 });
        }

        if (report.status === 'cleaned') {
            return NextResponse.json(
                { error: 'Questa zona risulta già bonificata.' },
                { status: 409 }
            );
        }

        // 2. Verifica Geofencing GPS (entro 60 metri)
        const distance = calculateDistanceMeters(report.lat, report.lng, userLat, userLng);
        if (distance > MAX_DISTANCE_METERS) {
            return NextResponse.json(
                {
                    error: `Sei a circa ${Math.round(distance)}m dal punto segnalato. Avvicinati entro ${MAX_DISTANCE_METERS}m per confermare la pulizia.`,
                },
                { status: 403 }
            );
        }

        // 3. Upload foto di prova su Supabase Storage
        const fileExt = photo.name.split('.').pop() || 'jpg';
        const filePath = `cleaned/${reportId}-${user.id}-${Date.now()}.${fileExt}`;
        const arrayBuffer = await photo.arrayBuffer();

        const { error: uploadError } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(filePath, arrayBuffer, {
                contentType: photo.type || 'image/jpeg',
                upsert: false,
            });

        if (uploadError) {
            return NextResponse.json(
                { error: `Errore caricamento foto: ${uploadError.message}` },
                { status: 500 }
            );
        }

        const { data: publicUrlData } = supabase.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

        const cleanedPhotoUrl = publicUrlData.publicUrl;
        const nowIso = new Date().toISOString();

        // 4. Aggiorna subito lo stato a 'cleaned'
        const { error: updateReportError } = await supabase
            .from('trash_reports')
            .update({
                status: 'cleaned',
                cleaned_at: nowIso,
                cleaned_by: user.id,
                cleaned_photo_url: cleanedPhotoUrl,
            })
            .eq('id', reportId);

        if (updateReportError) {
            return NextResponse.json({ error: updateReportError.message }, { status: 500 });
        }

        // 5. Accredita XP, Eco-Punti e aggiorna Streak
        const { data: prof } = await supabase
            .from('profiles')
            .select('xp, eco_points, streak_days, last_activity_date')
            .eq('id', user.id)
            .single();

        if (prof) {
            const streakUpdate = computeUpdatedStreak(prof.streak_days, prof.last_activity_date);
            await supabase
                .from('profiles')
                .update({
                    xp: (prof.xp ?? 0) + 100,
                    eco_points: (prof.eco_points ?? 0) + 20,
                    streak_days: streakUpdate.streak_days,
                    last_activity_date: streakUpdate.last_activity_date,
                })
                .eq('id', user.id);
        }

        return NextResponse.json({
            success: true,
            cleaned_at: nowIso,
            cleaned_photo_url: cleanedPhotoUrl,
        });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : 'Errore imprevisto del server.' },
            { status: 500 }
        );
    }
}