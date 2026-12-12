import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

interface SpeciesCatalogItem {
    species_id: string;
    dex_number: number;
    name: string;
    category: string;
    rarity: string;
    xp_report: number;
    hint: string;
}

export async function POST(req: Request) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Accesso richiesto.' }, { status: 401 });
        }

        const body = await req.json();
        const imageBase64: string | undefined = body?.imageBase64;

        if (!imageBase64) {
            return NextResponse.json({ error: 'Immagine mancante.' }, { status: 400 });
        }

        const geminiKey = process.env.GEMINI_API_KEY;
        if (!geminiKey) {
            return NextResponse.json(
                { error: 'Chiave GEMINI_API_KEY non configurata sul server (.env.local).' },
                { status: 503 }
            );
        }

        const { data, error: dbError } = await supabase
            .from('codex_species')
            .select('species_id, dex_number, name, category, rarity, xp_report, hint')
            .order('dex_number', { ascending: true });

        const speciesList = (data as SpeciesCatalogItem[] | null) ?? [];

        if (dbError || speciesList.length === 0) {
            return NextResponse.json(
                { error: 'Catalogo specie non disponibile nel database.' },
                { status: 500 }
            );
        }

        const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const catalogPrompt = speciesList
            .map(
                (s) =>
                    `species_id: "${s.species_id}" | #${s.dex_number} | Nome: "${s.name}" | Categoria: "${s.category}" | Dettagli: "${s.hint}"`
            )
            .join('\n');

        const prompt = `Sei il sistema di visione artificiale di Eco-Radar.
Analizza questa foto scattata sul campo.
1. Verifica se nell'immagine è presente un rifiuto abbandonato, un oggetto disperso o un degrado ambientale. Se la foto è buia, sfocata o non mostra alcun rifiuto (es. solo pavimento vuoto, selfie, schermo nero), imposta "is_waste": false.
2. Se è presente un rifiuto, associalo allo "species_id" più coerente scelto ESCLUSIVAMENTE dalla lista ufficiale qui sotto.

Rispondi SOLO con un oggetto JSON valido in questo formato esatto:
{
  "is_waste": true,
  "species_id": "<species_id_esatto>",
  "confidence": 0.92,
  "notes": "<breve descrizione di 1 frase del rifiuto identificato>"
}

Catalogo ufficiale:
${catalogPrompt}`;

        const modelsToTry = ['gemini-2.5-flash', 'gemini-2.0-flash'];
        let lastErrorDetail = '';

        for (const model of modelsToTry) {
            const aiRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    { text: prompt },
                                    {
                                        inline_data: {
                                            mime_type: 'image/jpeg',
                                            data: base64Clean,
                                        },
                                    },
                                ],
                            },
                        ],
                        generationConfig: {
                            temperature: 0.1,
                            responseMimeType: 'application/json',
                        },
                    }),
                }
            );

            if (!aiRes.ok) {
                lastErrorDetail = await aiRes.text();
                continue;
            }

            const aiJson = await aiRes.json();
            const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

            try {
                const parsed = JSON.parse(rawText);

                if (parsed.is_waste === false) {
                    return NextResponse.json(
                        {
                            error:
                                parsed.notes ||
                                'Nessun rifiuto rilevato nello scatto. Inquadra più da vicino il reperto e riprova.',
                        },
                        { status: 422 }
                    );
                }

                const matched = speciesList.find(
                    (s) => String(s.species_id).trim() === String(parsed.species_id).trim()
                );

                if (matched) {
                    return NextResponse.json({
                        species_id: matched.species_id,
                        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
                        notes: parsed.notes || 'Reperto catalogato automaticamente.',
                    });
                }
            } catch {
                lastErrorDetail = 'Risposta JSON AI non valida';
            }
        }

        console.error('Errore Gemini API:', lastErrorDetail);
        return NextResponse.json(
            {
                error:
                    'Impossibile classificare lo scatto automaticamente. Verifica la connessione o riprova con una luce migliore.',
            },
            { status: 502 }
        );
    } catch (err) {
        console.error('Errore /api/scan/identify:', err);
        return NextResponse.json(
            { error: 'Errore interno durante la scansione automatica.' },
            { status: 500 }
        );
    }
}