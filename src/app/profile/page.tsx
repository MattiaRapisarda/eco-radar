import { Suspense } from 'react';
import ProfileClient from '@/components/ProfileClient';
import { Compass } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function ProfilePage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center">
                    <Compass className="w-8 h-8 text-[#1E6F46] animate-spin" />
                </div>
            }
        >
            <ProfileClient />
        </Suspense>
    );
}