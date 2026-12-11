import { createBrowserClient } from '@supabase/ssr';

let client: ReturnType<typeof createBrowserClient> | undefined;

export function createClient() {
    if (!client) {
        const supabaseUrl =
            process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://izsbhjsqeofudiplrfwn.supabase.co';
        const supabaseKey =
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_FNMGECNyn6_WnwS2giiN8Q_Zlk9hH4Q';

        client = createBrowserClient(supabaseUrl, supabaseKey);
    }
    return client;
}