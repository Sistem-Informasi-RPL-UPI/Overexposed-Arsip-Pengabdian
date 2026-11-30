import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import FormulirBuku from "@/components/Tridharma/Buku/FormulirBuku";
import { getBukuDetail } from "@/lib/buku";
import { uraiTim } from "@/lib/hki-config";
import { getTridharmaPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Edit Data Buku | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// URL: /tridharma/buku/edit?id=123
// Penjaga akses di sisi server (proxy.ts sudah memblokir peran lain karena segmen "edit" = aksi tulis;
// ini lapisan kedua): hanya Dosen/Kaprodi yang menjadi pemilik buku itu yang boleh mengubah.
async function EditGuard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  const idNum = Number.parseInt(first(sp.id) ?? "", 10);
  if (!Number.isFinite(idNum) || idNum <= 0) notFound();

  const detail = await getBukuDetail(idNum);
  if (!detail) notFound();

  const perms = getTridharmaPermissions(session, detail.dosenIds);
  if (!perms.canUpdate) redirect("/akses-ditolak");

  // Susunan tim hanya ditampilkan (penulis pertama = ketua), perubahan tim belum didukung.
  const tim = uraiTim(detail.penulis, detail.dosen);

  return (
    <FormulirBuku
      awal={{
        id: detail.id,
        judul: detail.judul,
        tahun: detail.tahun,
        penerbit: detail.penerbit,
        isbn: detail.isbn,
        jenis: detail.jenis,
        ketua: tim[0] ?? null,
        anggota: tim.slice(1),
      }}
      kembaliHref="/tridharma/buku"
    />
  );
}

export default function EditBukuPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>}>
      <EditGuard searchParams={searchParams} />
    </Suspense>
  );
}
