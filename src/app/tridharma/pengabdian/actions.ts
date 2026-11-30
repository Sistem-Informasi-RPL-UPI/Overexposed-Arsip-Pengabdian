"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { catatLog } from "@/lib/log-aktivitas";
import { md5, normalJudul, susunPenulis } from "@/lib/tridharma-manual";
import { DANA_MAKS, JUDUL_MAKS, PENULIS_MAKS, SUMBER_DANA_MAKS, TAHUN_MIN } from "@/lib/kegiatan-form";

export type HasilAksi = { ok: boolean; pesan: string };

export type DataUbahPengabdian = {
  judul: string;
  tahun: number;
  sumberDana: string;
  dana: number; // rupiah
};

export type DataTambahPengabdian = DataUbahPengabdian & { penulis: string[] };

// Pengabdian dan penelitian satu tabel (`kegiatan`), dibedakan kolom `jenis`.
// Semua query di sini dikunci ke jenis "pengabdian" supaya id penelitian tidak bisa terkena.

// Cek di SERVER (bukan percaya tombol di layar): harus login, role Dosen/Kaprodi,
// dan dosen_id sesi termasuk anggota tim pengabdian tersebut.
async function cekPemilik(kegiatanId: number) {
  const session = await getSession();
  if (!session) return { error: "Sesi habis, silakan login lagi." as const };

  const kegiatan = await db.kegiatan.findFirst({
    where: { id: kegiatanId, jenis: "pengabdian" },
    select: { id: true, judul: true, anggota: { select: { dosen_id: true } } },
  });
  if (!kegiatan) return { error: "Pengabdian tidak ditemukan." as const };

  const dosenIds = kegiatan.anggota.map((a) => a.dosen_id).filter((x): x is number => x !== null);
  const perms = getTridharmaPermissions(session, dosenIds);
  if (!perms.canUpdate || session.dosen_id == null) {
    return { error: "Kamu hanya bisa mengubah atau menghapus pengabdian milikmu sendiri." as const };
  }
  return { session, kegiatan, dosenId: session.dosen_id };
}

// Validasi isian utama (dipakai tambah dan ubah). Mengembalikan pesan galat, atau null bila valid.
function validasi(d: DataUbahPengabdian): string | null {
  const tahunMaks = new Date().getFullYear() + 1;

  if (!d.judul || d.judul.length > JUDUL_MAKS) return `Judul wajib diisi (maksimal ${JUDUL_MAKS} karakter).`;
  if (!Number.isInteger(d.tahun) || d.tahun < TAHUN_MIN || d.tahun > tahunMaks) {
    return `Tahun harus berupa angka antara ${TAHUN_MIN} dan ${tahunMaks}.`;
  }
  if (!d.sumberDana || d.sumberDana.length > SUMBER_DANA_MAKS) {
    return `Sumber pendanaan wajib diisi (maksimal ${SUMBER_DANA_MAKS} karakter).`;
  }
  if (!Number.isInteger(d.dana) || d.dana < 0 || d.dana > DANA_MAKS) {
    return "Nilai dana harus berupa angka rupiah yang valid.";
  }
  return null;
}

function rapikan(d: DataUbahPengabdian): DataUbahPengabdian {
  return {
    judul: d.judul.replace(/\s+/g, " ").trim(),
    tahun: d.tahun,
    sumberDana: d.sumberDana.replace(/\s+/g, " ").trim(),
    dana: d.dana,
  };
}

function segarkan() {
  revalidatePath("/tridharma/pengabdian");
  revalidatePath("/tridharma/dashboard");
}

/**
 * Hapus pengabdian milik dosen yang login.
 * Satu pengabdian bisa punya beberapa dosen anggota, jadi yang dihapus lebih dulu hanya
 * keterkaitan dosen ini. Barisnya baru ikut terhapus kalau tidak ada dosen lain di timnya.
 */
export async function hapusPengabdian(kegiatanId: number): Promise<HasilAksi> {
  const cek = await cekPemilik(kegiatanId);
  if (cek.error) return { ok: false, pesan: cek.error };

  try {
    await db.$transaction(async (tx) => {
      await tx.kegiatanAnggota.deleteMany({
        where: { kegiatan_id: kegiatanId, dosen_id: cek.dosenId },
      });
      const sisaDosen = await tx.kegiatanAnggota.count({
        where: { kegiatan_id: kegiatanId, dosen_id: { not: null } },
      });
      if (sisaDosen === 0) {
        // anggota non-dosen (mis. mahasiswa) ikut dibersihkan supaya tidak jadi data yatim
        await tx.kegiatanAnggota.deleteMany({ where: { kegiatan_id: kegiatanId } });
        // select { id } wajib: tanpa select Prisma mengembalikan SEMUA kolom (termasuk `status`)
        // dan gagal (P2022) di database yang belum punya kolom itu.
        await tx.kegiatan.delete({ where: { id: kegiatanId }, select: { id: true } });
      }
    });
  } catch (err) {
    console.error("Gagal menghapus pengabdian:", err);
    return { ok: false, pesan: "Gagal menghapus pengabdian. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "hapus",
    objek: "dosen",
    detail: `Pengabdian: ${cek.kegiatan.judul}`.slice(0, 500),
  });
  // Sengaja TANPA revalidatePath: kalau daftar disegarkan di sini, baris (dan pop-up sukses
  // di dalamnya) langsung hilang. Penyegaran dipanggil dari tombol setelah pop-up sukses ditutup.
  return { ok: true, pesan: "Pengabdian dihapus." };
}

/** Ubah data utama pengabdian milik dosen yang login (anggota tim tidak diubah di sini). */
export async function ubahPengabdian(kegiatanId: number, data: DataUbahPengabdian): Promise<HasilAksi> {
  const cek = await cekPemilik(kegiatanId);
  if (cek.error) return { ok: false, pesan: cek.error };

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  try {
    // Skema sengaja tidak disentuh: kolom ini hanya dipakai penelitian.
    await db.kegiatan.update({
      where: { id: kegiatanId },
      data: { judul: d.judul, tahun: d.tahun, sumber_dana: d.sumberDana, dana_nominal: d.dana },
      select: { id: true },
    });
  } catch (err) {
    console.error("Gagal mengubah pengabdian:", err);
    return { ok: false, pesan: "Gagal menyimpan perubahan. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "ubah",
    objek: "dosen",
    detail: `Pengabdian: ${d.judul}`.slice(0, 500),
  });
  segarkan();
  return { ok: true, pesan: "Perubahan disimpan." };
}

/**
 * Tambah pengabdian secara manual. Langsung tersimpan ke tabel `kegiatan` dan tampil di daftar
 * (tanpa persetujuan Kaprodi). Nama pertama di daftar penulis dicatat sebagai ketua; pengaju
 * selalu ikut tercatat. Penulis yang namanya cocok dengan data dosen dihubungkan ke akun dosennya.
 */
export async function tambahPengabdian(data: DataTambahPengabdian): Promise<HasilAksi> {
  const session = await getSession();
  if (!session) return { ok: false, pesan: "Sesi habis, silakan login lagi." };
  const perms = getTridharmaPermissions(session);
  if (!perms.canCreate || session.dosen_id == null) {
    return { ok: false, pesan: "Hanya Dosen dan Kaprodi yang terhubung ke data dosen yang bisa menambah pengabdian." };
  }

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  if (data.penulis.length === 0) return { ok: false, pesan: "Isi minimal satu nama penulis." };
  if (data.penulis.length > PENULIS_MAKS) return { ok: false, pesan: `Penulis maksimal ${PENULIS_MAKS} orang.` };

  const kunci = md5(`manual|pengabdian|${normalJudul(d.judul)}|${d.tahun}`);

  try {
    const [semuaDosen, pengaju] = await Promise.all([
      db.dosen.findMany({ select: { id: true, nama: true, nama_normal: true } }),
      db.dosen.findUnique({ where: { id: session.dosen_id }, select: { id: true, nama: true, nama_normal: true } }),
    ]);
    if (!pengaju) return { ok: false, pesan: "Akun kamu belum terhubung ke data dosen." };

    const tim = susunPenulis(data.penulis, semuaDosen, pengaju, session.name);

    const hasil = await db.$transaction(async (tx) => {
      const ada = await tx.kegiatan.findUnique({
        where: { kunci },
        select: { id: true, anggota: { select: { nama_normal: true, dosen_id: true } } },
      });

      if (ada && ada.anggota.some((a) => a.dosen_id === pengaju.id)) {
        return { status: "sudah-ada" as const };
      }

      const kegiatanId =
        ada?.id ??
        (
          await tx.kegiatan.create({
            data: {
              kunci,
              jenis: "pengabdian",
              judul: d.judul,
              tahun: d.tahun,
              skema: null,
              sumber_dana: d.sumberDana,
              dana_nominal: d.dana,
              // `status` sengaja tidak diisi: tanpa alur persetujuan, nilainya tetap null.
              // (Tidak ditulis eksplisit supaya INSERT tidak menyebut kolom `status`.)
            },
            select: { id: true },
          })
        ).id;

      // Pengabdian yang sudah ada (dibuat pihak lain): hanya anggota baru yang ditambahkan
      const sudahAda = new Set((ada?.anggota ?? []).map((a) => a.nama_normal));
      const baris = tim
        .map((p, i) => ({
          kegiatan_id: kegiatanId,
          nama_normal: p.dosen?.nama_normal || p.kunci,
          nama: p.nama,
          peran: i === 0 && !ada ? ("ketua" as const) : ("anggota" as const),
          dosen_id: p.dosen?.id ?? null,
        }))
        .filter((r) => !sudahAda.has(r.nama_normal));

      await tx.kegiatanAnggota.createMany({ data: baris, skipDuplicates: true });
      return { status: ada ? ("digabung" as const) : ("baru" as const) };
    });

    if (hasil.status === "sudah-ada") {
      return { ok: false, pesan: "Pengabdian dengan judul dan tahun ini sudah ada di daftarmu." };
    }

    await catatLog({
      userId: session.sub,
      userNama: session.name,
      modul: "7",
      aksi: "tambah",
      objek: "dosen",
      detail: `Pengabdian: ${d.judul}`.slice(0, 500),
    });
    segarkan();
    return {
      ok: true,
      pesan:
        hasil.status === "digabung"
          ? "Pengabdian ini sudah ada di data dosen lain, kamu ditambahkan sebagai anggota."
          : "Pengabdian tersimpan dan langsung tampil di daftar.",
    };
  } catch (err) {
    console.error("Gagal menambah pengabdian:", err);
    return { ok: false, pesan: "Gagal menyimpan pengabdian. Coba lagi." };
  }
}
