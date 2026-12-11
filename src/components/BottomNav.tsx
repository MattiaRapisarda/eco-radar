'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Map, ScanLine, BookOpen, Flag, User } from 'lucide-react';

export default function BottomNav() {
    const pathname = usePathname();

    const navItems = [
        { href: '/', label: 'Mappa', icon: Map },
        { href: '/dex', label: 'Eco-Dex', icon: BookOpen },
        { href: '/scan', label: 'Scansiona', icon: ScanLine, isCenter: true },
        { href: '/raids', label: 'Raid', icon: Flag },
        { href: '/profile', label: 'Profilo', icon: User },
    ];

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-[1000] bg-[#14221D]/95 backdrop-blur-md border-t border-[#233B32]">
            <div className="max-w-md mx-auto flex items-center justify-around px-2 py-2">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;

                    if (item.isCenter) {
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="relative -top-4 flex flex-col items-center justify-center w-14 h-14 rounded-full bg-[#00E676] text-[#0B1310] shadow-[0_0_20px_rgba(0,230,118,0.45)] hover:scale-105 transition"
                            >
                                <Icon className="w-6 h-6 stroke-[2.5]" />
                            </Link>
                        );
                    }

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition ${isActive ? 'text-[#00E676]' : 'text-[#94A3B8] hover:text-[#F0FDF4]'
                                }`}
                        >
                            <Icon className="w-5 h-5" />
                            <span className="text-[10px] font-medium">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}