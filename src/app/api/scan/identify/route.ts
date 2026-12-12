import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

interface SpeciesCatalogItem {
    species_id: string;
    dex_number: number;
    name: string;
    category: string;
    rarity: string;
    xp_report: number;
    hazard_level: number | null;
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

        // Carica il catalogo specie per vincolare la classificazione AI agli species_id reali
        const { data, error: dbError } = await supabase
            .from('codex_species')
            .select('species_id, dex_number, name, category, rarity, xp_report, hazard_level')
            .order('dex_number', { ascending: true });

        const speciesList = (data as SpeciesCatalogItem[] | null) ?? [];

        if (dbError || speciesList.length === 0) {
            return NextResponse.json(
                { error: 'Catalogo specie non disponibile.' },
                { status: 500 }
            );
        }

        const geminiKey = process.env.GEMINI_API_KEY;

        // Se GEMINI_API_KEY è configurata, esegue l'analisi visiva multimodale
        if (geminiKey) {
            const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
            const catalogPrompt = speciesList
                .map(
                    (s) =>
                        `ID: "${s.species_id}" | #${s.dex_number} | Nome: "${s.name}" | Categoria: "${s.category}"`
                )
                .join('\n');

            const prompt = `Sei il sistema di riconoscimento ambientale di Eco-Radar.
Analizza la foto scattata sul campo e identifica il rifiuto abbandonato principale.
Scegli ESCLUSIVAMENTE uno degli ID presenti nel catalogo qui sotto.
Rispondi SOLO con un oggetto JSON valido nel formato:
{"species_id": "<ID_ESATTO>", "confidence": <numero tra 0 e 1>, "notes": "<breve nota di 1 frase sul rifiuto rilevato>"}

Catalogo ufficiale:
${catalogPrompt}`;

            const aiRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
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
                            temperature: 0.2,
                            responseMimeType: 'application/json',
                        },
                    }),
                }
            );

            if (aiRes.ok) {
                const aiJson = await aiRes.json();
                const rawText =
                    aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

                try {
                    const parsed = JSON.parse(rawText);
                    const matched = speciesList.find(
                        (s) => s.species_id === parsed.species_id
                    );
                    if (matched) {
                        return NextResponse.json({
                            species_id: matched.species_id,
                            confidence:
                                typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
                            notes: parsed.notes || 'Reperto identificato automaticamente.',
                            ai_enabled: true,
                        });
                    }
                } catch {
                    // Prosegue verso il fallback manuale se la risposta JSON non è valida
                }
            }
        }

        // Fallback se GEMINI_API_KEY non è configurata o l'AI non trova corrispondenza
        return NextResponse.json({
            species_id: speciesList[0].species_id,
            confidence: 0,
            notes: 'Seleziona o conferma la specie dal catalogo qui sotto.',
            ai_enabled: false,
        });
    } catch (err) {
        console.error('Errore /api/scan/identify:', err);
        return NextResponse.json(
            { error: 'Errore interno durante l’analisi dello scatto.' },
            { status: 500 }
        );
    }
}