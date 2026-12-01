import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { FormulirKelas } from "@/components/Tridharma/Pengajaran/FormulirPengajaran";
import { getPengajaranPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";
import { apiGetKelasDetail, apiGetMatkulList } from "@/lib/pengajaran-api-client";

export const metadata: Metadata = {
  title: "Formulir Kelas | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Konten({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  // Hanya Dosen yang boleh menambah/mengubah kelas (PRD 5.4). Kaprodi dan Staff Kaprodi hanya melihat.
  if (!getPengajaranPermissions(session).canManageOwnKelasBerkas) redirect("/akses-ditolak");

  if (session.dosen_id == null) {
    return (
      <div className="mx-auto w-full max-w-[1280px] p-8">
        <section className="rounded-xl bg-[var(--color-bg-surface)] p-6 text-sm text-[var(--color-text-secondary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          Akun ini belum terhubung ke data dosen. Isi SINTA ID terlebih dahulu agar kelas bisa ditambahkan.
        </section>
      </div>
    );
  }

  const matkul = (await apiGetMatkulList()) ?? [];

  const rawId = first(sp.id);
  if (rawId) {
    const idNum = Number.parseInt(rawId, 10);
    if (!Number.isFinite(idNum) || idNum <= 0) notFound();
    const kelas = await apiGetKelasDetail(idNum);
    if (!kelas) notFound();
    if (kelas.dosen_id !== session.dosen_id) redirect("/akses-ditolak");
    return (
      <FormulirKelas
        matkul={matkul}
        awal={{
          id: kelas.id,
          matkul_id: kelas.matkul_id,
          tahun_ajaran: kelas.tahun_ajaran,
          semester: kelas.semester,
        }}
      />
    );
  }

  return <FormulirKelas matkul={matkul} />;
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[var(--color-text-secondary)]">Memuat formulir...</div>}>
      <Konten searchParams={searchParams} />
    </Suspense>
  );
}