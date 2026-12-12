import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

export async function DELETE() {
    try {
        // 1. Verifica l'utente autenticato dalla sessione corrente
        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Utente non autenticato' }, { status: 401 });
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!supabaseUrl || !serviceRoleKey) {
            return NextResponse.json(
                { error: 'Configurazione server incompleta (Service Role Key mancante)' },
                { status: 500 }
            );
        }

        // 2. Client admin per eliminare definitivamente l'utente da Auth
        const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
            auth: { autoRefreshToken: false, persistSession: false },
        });

        // Pulizia esplicita dei record collegati (se non hai ON DELETE CASCADE sulle FK)
        await Promise.all([
            adminClient.from('user_codex').delete().eq('user_id', user.id),
            adminClient.from('clean_raid_participants').delete().eq('user_id', user.id),
            adminClient.from('profiles').delete().eq('id', user.id),
        ]);

        const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);

        if (deleteError) {
            return NextResponse.json({ error: deleteError.message }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : 'Errore imprevisto' },
            { status: 500 }
        );
    }
}