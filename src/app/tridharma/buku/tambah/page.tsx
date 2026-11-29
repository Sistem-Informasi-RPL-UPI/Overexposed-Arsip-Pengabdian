import type { Metadata } from "next";
import { Suspense } from "react";

import HalamanFormulirBuku from "@/components/Tridharma/Buku/HalamanFormulirBuku";

export const metadata: Metadata = {
  title: "Formulir Data Buku | Sistem Informasi RPL",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>}>
      <HalamanFormulirBuku />
    </Suspense>
  );
}
