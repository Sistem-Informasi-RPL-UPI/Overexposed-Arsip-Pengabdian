import type { Metadata } from "next";
import { Suspense } from "react";

import HalamanFormulirHki from "@/components/Tridharma/Hki/HalamanFormulirHki";

export const metadata: Metadata = {
  title: "Formulir Data HKI | Sistem Informasi RPL",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#444653]">Memuat formulir...</div>}>
      <HalamanFormulirHki />
    </Suspense>
  );
}
