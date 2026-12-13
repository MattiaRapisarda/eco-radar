import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const CLEAN_VERIFICATION_RADIUS_METERS = 25;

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

export async function POST(req: NextRequest) {
    try {
        const supabase = await createClient();

        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Non autenticato.' }, { status: 401 });
        }

        const formData = await req.formData();
        const reportId = String(formData.get('reportId') || '').trim();
        const lat = Number(formData.get('lat'));
        const lng = Number(formData.get('lng'));
        const photo = formData.get('photo');

        if (!reportId || Number.isNaN(lat) || Number.isNaN(lng)) {
            return NextResponse.json(
                { error: 'Dati di verifica mancanti o non validi.' },
                { status: 400 }
            );
        }

        if (!(photo instanceof File) || photo.size === 0) {
            return NextResponse.json(
                { error: 'È richiesta una foto dell’area ripulita.' },
                { status: 400 }
            );
        }

        const { data: report, error: reportError } = await supabase
            .from('trash_reports')
            .select('id, lat, lng, status')
            .eq('id', reportId)
            .single();

        if (reportError || !report) {
            return NextResponse.json(
                { error: 'Segnalazione non trovata.' },
                { status: 404 }
            );
        }

        if (report.status === 'cleaned') {
            return NextResponse.json(
                { error: 'Questa segnalazione risulta già bonificata.' },
                { status: 409 }
            );
        }

        const distance = Math.round(
            getDistanceMeters(report.lat, report.lng, lat, lng)
        );

        if (distance > CLEAN_VERIFICATION_RADIUS_METERS) {
            return NextResponse.json(
                {
                    error: `Sei a ${distance}m dal punto segnalato. Avvicinati entro ${CLEAN_VERIFICATION_RADIUS_METERS}m per verificare la pulizia.`,
                },
                { status: 400 }
            );
        }

        const ext = (photo.name.split('.').pop() || 'jpg').toLowerCase();
        const filePath = `cleaned/${report.id}/${user.id}-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
            .from('trash-photos')
            .upload(filePath, photo, {
                contentType: photo.type || 'image/jpeg',
                upsert: false,
            });

        if (uploadError) {
            return NextResponse.json(
                { error: `Errore caricamento foto: ${uploadError.message}` },
                { status: 500 }
            );
        }

        const {
            data: { publicUrl },
        } = supabase.storage.from('trash-photos').getPublicUrl(filePath);

        const cleanedAt = new Date().toISOString();

        const { error: updateReportError } = await supabase
            .from('trash_reports')
            .update({
                status: 'cleaned',
                cleaned_at: cleanedAt,
                cleaned_photo_url: publicUrl,
                cleaned_by: user.id,
            })
            .eq('id', report.id)
            .eq('status', 'open');

        if (updateReportError) {
            return NextResponse.json(
                { error: `Errore aggiornamento segnalazione: ${updateReportError.message}` },
                { status: 500 }
            );
        }

        const { data: profile } = await supabase
            .from('profiles')
            .select('total_xp')
            .eq('id', user.id)
            .single();

        const nextXp = (profile?.total_xp ?? 0) + 100;

        await supabase
            .from('profiles')
            .update({ total_xp: nextXp })
            .eq('id', user.id);

        return NextResponse.json({
            ok: true,
            cleaned_at: cleanedAt,
            cleaned_photo_url: publicUrl,
            xp_awarded: 100,
            total_xp: nextXp,
        });
    } catch {
        return NextResponse.json(
            { error: 'Errore interno durante la verifica della bonifica.' },
            { status: 500 }
        );
    }
}