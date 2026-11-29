import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import FormulirKegiatan from "@/components/Tridharma/Pengabdian/FormulirKegiatan";
import { getKegiatanDetail } from "@/lib/penelitian";
import { getTridharmaPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Edit Data Pengabdian | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// URL: /tridharma/pengabdian/edit?id=123
// Penjaga akses di sisi server (proxy.ts sudah memblokir peran lain karena segmen "edit" = aksi tulis;
// ini lapisan kedua): hanya Dosen/Kaprodi yang menjadi anggota tim pengabdian itu yang boleh mengubah.
async function EditGuard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  const idNum = Number.parseInt(first(sp.id) ?? "", 10);
  if (!Number.isFinite(idNum) || idNum <= 0) notFound();

  const detail = await getKegiatanDetail(idNum, "pengabdian");
  if (!detail) notFound();

  const perms = getTridharmaPermissions(session, detail.dosenIds);
  if (!perms.canUpdate) redirect("/akses-ditolak");

  // Susunan tim hanya ditampilkan (ketua dulu, lalu anggota), perubahan tim belum didukung.
  const penulis = [detail.ketua?.nama, ...detail.anggota.map((a) => a.nama)].filter((n): n is string => !!n).join("; ");

  return (
    <FormulirKegiatan
      awal={{
        id: detail.id,
        judul: detail.judul,
        tahun: detail.tahun,
        sumberDana: detail.sumberDana,
        dana: detail.dana,
        penulis,
      }}
      kembaliHref="/tridharma/pengabdian"
    />
  );
}

export default function EditPengabdianPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>}>
      <EditGuard searchParams={searchParams} />
    </Suspense>
  );
}
