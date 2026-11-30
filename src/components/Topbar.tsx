"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ChevronDown } from "lucide-react";

interface User {
  sub: string;
  name: string;
  email: string;
  nip: string;
  role: string;
  dosen_id: string | null;
}

export default function TopBar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await fetch("/api/me", {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        });

        if (!response.ok) {
          setUser(null);
          return;
        }

        const data = await response.json();

        if (data.authenticated) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Error mengambil session:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [pathname]);

  if (pathname === "/login" || pathname.startsWith("/login/")) {
    return null;
  }

  const initials =
    user?.name
      ?.split(" ")
      .map((word) => word[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "G";

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#eaedff] bg-white pl-16 pr-4 sm:pr-6 lg:px-6">
      <span className="truncate rounded-full bg-[#e2e7ff] px-2.5 py-1 font-[family-name:var(--font-lexend)] text-[11px] font-bold leading-[14px] tracking-[0.44px] text-[#00288e]">
        Semester Genap 2024/2025
      </span>

      <div className="flex items-center gap-2">
        <div className="text-right">
          <p className="max-w-[140px] truncate font-[family-name:var(--font-lexend)] text-xs font-semibold leading-4 tracking-[0.24px] text-[#131b2e] sm:max-w-none">
            {loading ? "Memuat..." : user?.name || "Pengunjung (Guest)"}
          </p>

          <p className="hidden whitespace-pre text-[11px] font-bold leading-[14px] tracking-[0.44px] text-[#444653] sm:block">
            {user
              ? `${user.role} / NIP: ${user.nip || "-"}`
              : "Umum / Akses Publik"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <Avatar className="size-8 shadow-[0_0_0_2px_#39b8fd]">
            <AvatarImage
              src="/profile.png"
              alt={user?.name || "Pengunjung (Guest)"}
            />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>

          <ChevronDown className="size-3 text-[#444653]" aria-hidden />
        </div>
      </div>
    </header>
  );
}
