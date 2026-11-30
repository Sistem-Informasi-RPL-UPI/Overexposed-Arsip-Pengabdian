import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import FormulirBuku from "@/components/Tridharma/Buku/FormulirBuku";
import { labelJenis } from "@/lib/buku-config";
import { uraiTim } from "@/lib/hki-config";
import { getSession } from "@/lib/session";
import {
  apiGetBukuDetail,
  apiGetDaftarDosen,
} from "@/lib/tridarma-api-client";

export const metadata: Metadata = {
  title: "Edit Data Buku | Sistem Informasi RPL",
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

async function EditGuard({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const session = await getSession();
  if (!session) redirect("/sso/login");

  const idNum = Number.parseInt(first(sp.id) ?? "", 10);
  if (!Number.isFinite(idNum) || idNum <= 0) notFound();

  const [detail, daftarDosen] = await Promise.all([
    apiGetBukuDetail(idNum),
    apiGetDaftarDosen(),
  ]);
  if (!detail) notFound();
  if (!detail.bisa_diubah) redirect("/akses-ditolak");

  const sintaById = new Map(daftarDosen.map((d) => [d.id, d.sinta_id]));
  const penulisText =
    detail.penulis?.trim() ||
    detail.dosen
      .map((d) => d.nama)
      .filter(Boolean)
      .join("; ");
  const tim = uraiTim(
    penulisText,
    detail.dosen.map((d) => ({
      nama: d.nama,
      sintaId: sintaById.get(d.id) ?? null,
    })),
  );

  return (
    <FormulirBuku
      awal={{
        id: detail.id,
        judul: detail.judul,
        tahun: detail.tahun,
        penerbit: detail.penerbit ?? "",
        isbn: detail.isbn ?? "",
        jenis: detail.kategori ? labelJenis(detail.kategori) : "",
        ketua: tim[0] ?? null,
        anggota: tim.slice(1),
      }}
      kembaliHref="/tridharma/buku"
    />
  );
}

export default function EditBukuPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>
      }
    >
      <EditGuard searchParams={searchParams} />
    </Suspense>
  );
}
