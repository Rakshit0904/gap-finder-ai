"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  studentName: string;
  studentEmail: string;
}

export function Navbar({ studentName, studentEmail }: NavbarProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-slate-900">
            <Stethoscope className="h-5 w-5 text-indigo-600" />
            <span>GapFinder AI</span>
          </Link>
          <Link href="/how-it-works" className="text-xs font-medium text-slate-600 hover:text-indigo-600 sm:text-sm">
            How It Works
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-xs sm:text-sm">
            <p className="font-medium text-slate-900">{studentName}</p>
            <p className="text-slate-500">{studentEmail}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={loading}>
            <LogOut className="mr-1.5 h-4 w-4" />
            {loading ? "Signing out..." : "Sign Out"}
          </Button>
        </div>
      </div>
    </header>
  );
}