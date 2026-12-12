import { Suspense } from 'react';
import RaidsClient from '@/components/RaidsClient';
import { Compass } from 'lucide-react';

export default function RaidsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3">
                    <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                    <p className="text-xs font-semibold text-[#5C6B63]">
                        Caricamento Clean Raids...
                    </p>
                </div>
            }
        >
            <RaidsClient />
        </Suspense>
    );
}