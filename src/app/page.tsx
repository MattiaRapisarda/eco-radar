import { Suspense } from 'react';
import HomeClient from '@/components/HomeClient';
import { Radar } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0B1310] flex items-center justify-center">
          <Radar className="w-8 h-8 text-[#00E676] animate-spin" />
        </div>
      }
    >
      <HomeClient />
    </Suspense>
  );
}