"use client";

import HapusTridharmaButton from "@/components/Tridharma/HapusTridharmaButton";
import { hapusPengabdian } from "@/app/tridharma/pengabdian/actions";

export default function HapusPengabdianButton({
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
      entityLabel="pengabdian"
      entityTitle="Pengabdian"
      onDeleteAction={hapusPengabdian}
    />
  );
}
