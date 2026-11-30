"use client";

import HapusTridharmaButton from "@/components/Tridharma/HapusTridharmaButton";
import { hapusPenelitian } from "@/app/tridharma/penelitian/actions";

export default function HapusPenelitianButton({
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
      entityLabel="penelitian"
      entityTitle="Penelitian"
      onDeleteAction={hapusPenelitian}
    />
  );
}
