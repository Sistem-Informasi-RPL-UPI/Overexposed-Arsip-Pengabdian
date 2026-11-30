"use client";

import HapusTridharmaButton from "@/components/Tridharma/HapusTridharmaButton";
import { hapusPublikasi } from "@/app/tridharma/publikasi/actions";

export default function HapusPublikasiButton({
  id,
  judul,
}: {
  id: number;
  judul: string;
}) {
  return (
    <HapusTridharmaButton
      id={id}
      judul={judul}
      entityLabel="publikasi"
      entityTitle="Publikasi"
      onDeleteAction={hapusPublikasi}
    />
  );
}
