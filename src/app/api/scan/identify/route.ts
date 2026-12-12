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

        const geminiKey = process.env.GEMINI_API_KEY?.trim();
        if (!geminiKey) {
            return NextResponse.json(
                { error: 'Chiave GEMINI_API_KEY non trovata in .env.local.' },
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

        const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const base64Clean = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');

        const standardSpecies = speciesList.filter((s) => s.species_id !== 'UNLISTED_WASTE');
        const catalogPrompt = standardSpecies
            .map(
                (s) =>
                    `species_id: "${s.species_id}" | dex_number: ${s.dex_number} | Nome: "${s.name}" | Categoria: "${s.category}"`
            )
            .join('\n');

        const prompt = `Sei il sistema di visione artificiale di Eco-Radar.
Analizza questa foto scattata sul campo.

Regole di classificazione:
1. Se nella foto NON c'è alcun rifiuto o oggetto abbandonato (es. foto buia, sfocata, muro vuoto, volto/selfie, schermo), rispondi con "is_waste": false.
2. Se c'è un rifiuto abbandonato, cerca prima la corrispondenza più coerente nel Catalogo Ufficiale qui sotto.
3. Se il rifiuto è chiaramente un oggetto abbandonato ma NON rientra in nessuna delle categorie del Catalogo Ufficiale (es. piccolo elettrodomestico, indumento, giocattolo, mobile, attrezzo, oggetto insolito), usa:
   - "species_id": "UNLISTED_WASTE"
   - "dex_number": 101
   - e scrivi il nome specifico dell'oggetto rilevato in "detected_label" (es. "Ombrello rotto", "Tastiera PC abbandonata").

Rispondi SOLO con questo JSON valido:
{
  "is_waste": true,
  "species_id": "<species_id dal catalogo oppure UNLISTED_WASTE>",
  "dex_number": <numero intero>,
  "detected_label": "<nome specifico dell'oggetto rilevato>",
  "confidence": 0.90,
  "notes": "<breve descrizione in italiano di 1 frase del reperto>"
}

Catalogo ufficiale:
${catalogPrompt}`;

        const modelsToTry = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
        let lastErrorDetail = 'Nessuna risposta valida dai modelli.';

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
                                            mime_type: mimeType,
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
                const errBody = await aiRes.text();
                lastErrorDetail = `HTTP ${aiRes.status} (${model}): ${errBody.slice(0, 180)}`;
                continue;
            }

            const aiJson = await aiRes.json();
            const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

            try {
                const cleanedJson = rawText
                    .replace(/^```json\s*/i, '')
                    .replace(/```\s*$/i, '')
                    .trim();
                const parsed = JSON.parse(cleanedJson);

                if (parsed.is_waste === false) {
                    return NextResponse.json(
                        {
                            error:
                                parsed.notes ||
                                'Nessun rifiuto rilevato nello scatto. Avvicinati al reperto e riprova.',
                        },
                        { status: 422 }
                    );
                }

                const aiSpeciesId = String(parsed.species_id ?? '').trim().toLowerCase();
                const aiDexNum = Number(parsed.dex_number);

                const matched =
                    speciesList.find(
                        (s) => String(s.species_id).trim().toLowerCase() === aiSpeciesId
                    ) ||
                    speciesList.find((s) => s.dex_number === aiDexNum) ||
                    speciesList.find((s) => s.species_id === 'UNLISTED_WASTE');

                if (matched) {
                    const isUnlisted = matched.species_id === 'UNLISTED_WASTE';
                    const labelPrefix =
                        isUnlisted && parsed.detected_label
                            ? `Oggetto rilevato: ${parsed.detected_label}. `
                            : '';

                    return NextResponse.json({
                        species_id: matched.species_id,
                        detected_label: parsed.detected_label || matched.name,
                        is_unlisted: isUnlisted,
                        confidence:
                            typeof parsed.confidence === 'number' ? parsed.confidence : 0.85,
                        notes: `${labelPrefix}${parsed.notes || 'Reperto catalogato automaticamente.'}`,
                    });
                }

                lastErrorDetail = `ID AI non mappato: "${parsed.species_id}"`;
            } catch {
                lastErrorDetail = `JSON AI non valido: ${rawText.slice(0, 120)}`;
            }
        }

        console.error('Errore Gemini API:', lastErrorDetail);
        return NextResponse.json(
            { error: `Classificazione non riuscita: ${lastErrorDetail}` },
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