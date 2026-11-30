import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import FormulirHki from "@/components/Tridharma/Hki/FormulirHki";
import { uraiTim } from "@/lib/hki-config";
import { getSession } from "@/lib/session";
import {
  apiGetDaftarDosen,
  apiGetIprsDetail,
  apiGetProfilDosen,
} from "@/lib/tridarma-api-client";

export const metadata: Metadata = {
  title: "Edit Data HKI | Sistem Informasi RPL",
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

  const [detail, daftarDosen, profil] = await Promise.all([
    apiGetIprsDetail(idNum),
    apiGetDaftarDosen(),
    session.dosen_id !== null
      ? apiGetProfilDosen(session.dosen_id)
      : Promise.resolve(null),
  ]);
  if (!detail) notFound();
  if (!detail.bisa_diubah) redirect("/akses-ditolak");

  const sintaById = new Map(daftarDosen.map((d) => [d.id, d.sinta_id]));
  const inventorText =
    detail.inventor?.trim() ||
    detail.dosen
      .map((d) => d.nama)
      .filter(Boolean)
      .join("; ");
  const tim = uraiTim(
    inventorText,
    detail.dosen.map((d) => ({
      nama: d.nama,
      sintaId: sintaById.get(d.id) ?? null,
    })),
  );

  return (
    <FormulirHki
      awal={{
        id: detail.id,
        judul: detail.judul,
        tahun: detail.tahun,
        jenis: detail.jenis ?? "",
        ketua: tim[0] ?? null,
        anggota: tim.slice(1),
      }}
      programStudi={profil?.departemen ?? undefined}
      kembaliHref="/tridharma/hki"
    />
  );
}

export default function EditHkiPage({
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
