import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { FormulirMatkul } from "@/components/Tridharma/Pengajaran/FormulirPengajaran";
import { getPengajaranPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";
import { apiGetMatkulList } from "@/lib/pengajaran-api-client";

export const metadata: Metadata = {
  title: "Formulir Mata Kuliah | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Konten({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  // Hanya Kaprodi dan Staff Kaprodi yang mengelola mata kuliah (PRD 5.4).
  if (!getPengajaranPermissions(session).canManageMatkul) redirect("/akses-ditolak");

  const rawId = first(sp.id);
  if (rawId) {
    const idNum = Number.parseInt(rawId, 10);
    if (!Number.isFinite(idNum) || idNum <= 0) notFound();
    const daftar = (await apiGetMatkulList()) ?? [];
    const m = daftar.find((x) => x.id === idNum);
    if (!m) notFound();
    return <FormulirMatkul awal={{ id: m.id, kode: m.kode, nama: m.nama, sks: m.sks }} />;
  }

  return <FormulirMatkul />;
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[var(--color-text-secondary)]">Memuat formulir...</div>}>
      <Konten searchParams={searchParams} />
    </Suspense>
  );
}