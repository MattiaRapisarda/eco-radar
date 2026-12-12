'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Flag, Camera, BookOpen, Backpack } from 'lucide-react';

interface BottomNavProps {
    unlockedCount?: number;
    totalSpecies?: number;
}

export function BottomNav({ unlockedCount = 0, totalSpecies = 100 }: BottomNavProps) {
    const pathname = usePathname();

    const isActive = (path: string) => pathname === path;

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-1000 bg-[#FAF8F3]/95 backdrop-blur-md border-t border-[#E2DDD2] px-2 pb-safe">
            <div className="max-w-md mx-auto h-16 flex items-center justify-around relative">
                <Link
                    href="/"
                    className={`flex flex-col items-center justify-center gap-1 w-14 transition ${isActive('/') ? 'text-[#1E6F46] font-bold' : 'text-[#5C6B63] hover:text-[#17261E]'
                        }`}
                >
                    <div className="relative">
                        <Compass className="w-5 h-5" strokeWidth={isActive('/') ? 2.4 : 1.9} />
                        {isActive('/') && (
                            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1E6F46]" />
                        )}
                    </div>
                    <span className="text-[10px] tracking-tight uppercase">Mappa</span>
                </Link>

                <Link
                    href="/raids"
                    className={`flex flex-col items-center justify-center gap-1 w-14 transition ${isActive('/raids') ? 'text-[#1E6F46] font-bold' : 'text-[#5C6B63] hover:text-[#17261E]'
                        }`}
                >
                    <Flag className="w-5 h-5" strokeWidth={isActive('/raids') ? 2.4 : 1.9} />
                    <span className="text-[10px] tracking-tight uppercase">Missioni</span>
                </Link>

                <div className="relative -top-3 flex flex-col items-center">
                    <Link
                        href="/scan"
                        className="w-14 h-14 rounded-full bg-[#1E6F46] hover:bg-[#175736] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(30,111,70,0.35)] border-4 border-[#FAF8F3] transition transform active:scale-95"
                        aria-label="Cataloga rifiuto"
                    >
                        <Camera className="w-6 h-6" strokeWidth={2.2} />
                    </Link>
                    <span className="text-[10px] font-bold text-[#17261E] tracking-tight uppercase mt-0.5">
                        Cataloga
                    </span>
                </div>

                <Link
                    href="/dex"
                    className={`relative flex flex-col items-center justify-center gap-1 w-14 transition ${isActive('/dex') ? 'text-[#1E6F46] font-bold' : 'text-[#5C6B63] hover:text-[#17261E]'
                        }`}
                >
                    <span className="absolute -top-1.5 right-0 bg-[#1E6F46] text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full shadow-xs">
                        {unlockedCount}/{totalSpecies}
                    </span>
                    <BookOpen className="w-5 h-5" strokeWidth={isActive('/dex') ? 2.4 : 1.9} />
                    <span className="text-[10px] tracking-tight uppercase">Eco-Dex</span>
                </Link>

                <Link
                    href="/profile"
                    className={`flex flex-col items-center justify-center gap-1 w-14 transition ${isActive('/profile') ? 'text-[#1E6F46] font-bold' : 'text-[#5C6B63] hover:text-[#17261E]'
                        }`}
                >
                    <Backpack className="w-5 h-5" strokeWidth={isActive('/profile') ? 2.4 : 1.9} />
                    <span className="text-[10px] tracking-tight uppercase">Profilo</span>
                </Link>
            </div>
        </nav>
    );
}

export default BottomNav;