import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import FormulirHki from "@/components/Tridharma/Hki/FormulirHki";
import { getHkiDetail, getProfilPengusul } from "@/lib/hki";
import { uraiTim } from "@/lib/hki-config";
import { getTridharmaPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Edit Data HKI | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// URL: /tridharma/hki/edit?id=123
// Penjaga akses di sisi server (proxy.ts sudah memblokir peran lain karena segmen "edit" = aksi tulis;
// ini lapisan kedua): hanya Dosen/Kaprodi yang menjadi pemilik HKI itu yang boleh mengubah.
async function EditGuard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  const idNum = Number.parseInt(first(sp.id) ?? "", 10);
  if (!Number.isFinite(idNum) || idNum <= 0) notFound();

  const detail = await getHkiDetail(idNum);
  if (!detail) notFound();

  const perms = getTridharmaPermissions(session, detail.dosenIds);
  if (!perms.canUpdate) redirect("/akses-ditolak");

  // Susunan tim hanya ditampilkan (inventor pertama = ketua), perubahan tim belum didukung.
  const tim = uraiTim(detail.inventor, detail.dosen);
  const profil = session.dosen_id !== null ? await getProfilPengusul(session.dosen_id) : null;

  return (
    <FormulirHki
      awal={{
        id: detail.id,
        judul: detail.judul,
        tahun: detail.tahun,
        jenis: detail.jenis,
        ketua: tim[0] ?? null,
        anggota: tim.slice(1),
      }}
      programStudi={profil?.departemen ?? undefined}
      kembaliHref="/tridharma/hki"
    />
  );
}

export default function EditHkiPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>}>
      <EditGuard searchParams={searchParams} />
    </Suspense>
  );
}
