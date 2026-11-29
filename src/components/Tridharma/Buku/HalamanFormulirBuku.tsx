import { redirect } from "next/navigation";

import FormulirBuku from "@/components/Tridharma/Buku/FormulirBuku";
// Profil pengusul dan pilihan dosen dipakai bersama dengan halaman HKI
import { getDosenPilihan, getProfilPengusul } from "@/lib/hki";
import { getTridharmaPermissions } from "@/lib/rbac";
import { getSession } from "@/lib/session";

/**
 * Isi halaman /tridharma/buku/tambah.
 * Harus dirender di dalam <Suspense> karena membaca cookie sesi.
 */
export default async function HalamanFormulirBuku() {
  const session = await getSession();

  // proxy.ts sudah memblokir peran lain (segmen "tambah" = aksi tulis); ini lapisan kedua.
  if (!session || !getTridharmaPermissions(session).canCreate) {
    redirect("/akses-ditolak");
  }

  if (session.dosen_id === null) {
    return (
      <div className="mx-auto w-full max-w-[1280px] p-8">
        <section className="rounded-xl bg-white p-6 text-sm text-[#444653] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          Akun ini belum terhubung ke data dosen. Isi SINTA ID terlebih dahulu agar data buku bisa ditambahkan.
        </section>
      </div>
    );
  }

  const dosenId = session.dosen_id;
  const [profil, daftarDosen] = await Promise.all([getProfilPengusul(dosenId), getDosenPilihan()]);

  return (
    <FormulirBuku
      ketua={{ nama: profil?.nama ?? session.name, sintaId: profil?.sinta_id ?? null }}
      // Dosen yang login sudah jadi ketua, jadi tidak ikut di pilihan anggota
      daftarDosen={daftarDosen.filter((d) => d.id !== dosenId)}
      draftKey={`draf-buku:${session.sub}`}
    />
  );
}
