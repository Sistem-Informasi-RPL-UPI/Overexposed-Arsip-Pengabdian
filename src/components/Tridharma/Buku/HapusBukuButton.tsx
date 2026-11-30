"use client";

import HapusTridharmaButton from "@/components/Tridharma/HapusTridharmaButton";
import { hapusBuku } from "@/app/tridharma/buku/actions";

export default function HapusBukuButton({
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
      entityLabel="buku"
      entityTitle="Buku"
      onDeleteAction={hapusBuku}
    />
  );
}
