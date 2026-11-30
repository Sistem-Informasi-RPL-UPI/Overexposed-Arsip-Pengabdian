"use client";

import HapusTridharmaButton from "@/components/Tridharma/HapusTridharmaButton";
import { hapusHki } from "@/app/tridharma/hki/actions";

export default function HapusHkiButton({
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
      entityLabel="HKI"
      entityTitle="HKI"
      onDeleteAction={hapusHki}
    />
  );
}
