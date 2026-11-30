"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { catatLog } from "@/lib/log-aktivitas";
import { md5, normalJudul } from "@/lib/tridharma-manual";
import { TAHUN_MIN } from "@/lib/kegiatan-form";
import {
  HKI_JENIS_MAKS,
  HKI_JUDUL_MAKS,
  HKI_STATUS_AWAL,
  susunTimHki,
  type AnggotaBaru,
} from "@/lib/hki-config";

export type HasilAksi = { ok: boolean; pesan: string };

export type DataUbahHki = {
  judul: string;
  tahun: number;
  jenis: string; // tipe: Hak Cipta, Merek, dst.
};

// Ketua = pengaju (otomatis). `anggota` = anggota tambahan sesuai urutan di formulir.
export type DataTambahHki = DataUbahHki & { anggota: AnggotaBaru[] };

// Cek di SERVER (bukan percaya tombol di layar): harus login, role Dosen/Kaprodi,
// dan dosen_id sesi termasuk pemilik HKI tersebut.
async function cekPemilik(hkiId: number) {
  const session = await getSession();
  if (!session) return { error: "Sesi habis, silakan login lagi." as const };

  const hki = await db.iprs.findUnique({
    where: { id: hkiId },
    select: { id: true, judul: true, iprs_dosen: { select: { dosen_id: true } } },
  });
  if (!hki) return { error: "HKI tidak ditemukan." as const };

  const perms = getTridharmaPermissions(
    session,
    hki.iprs_dosen.map((x) => x.dosen_id),
  );
  if (!perms.canUpdate || session.dosen_id == null) {
    return { error: "Kamu hanya bisa mengubah atau menghapus HKI milikmu sendiri." as const };
  }
  return { session, hki, dosenId: session.dosen_id };
}

// Validasi isian utama (dipakai tambah dan ubah). Mengembalikan pesan galat, atau null bila valid.
function validasi(d: DataUbahHki): string | null {
  const tahunMaks = new Date().getFullYear() + 1;

  if (!d.judul || d.judul.length > HKI_JUDUL_MAKS) return `Judul wajib diisi (maksimal ${HKI_JUDUL_MAKS} karakter).`;
  if (!Number.isInteger(d.tahun) || d.tahun < TAHUN_MIN || d.tahun > tahunMaks) {
    return `Tahun harus berupa angka antara ${TAHUN_MIN} dan ${tahunMaks}.`;
  }
  if (!d.jenis || d.jenis.length > HKI_JENIS_MAKS) return `Tipe HKI wajib diisi (maksimal ${HKI_JENIS_MAKS} karakter).`;
  return null;
}

const rapi = (s: string) => s.replace(/\s+/g, " ").trim();

function rapikan(d: DataUbahHki): DataUbahHki {
  return {
    judul: rapi(d.judul),
    tahun: d.tahun,
    jenis: rapi(d.jenis),
  };
}

function segarkan() {
  revalidatePath("/tridharma/hki");
  revalidatePath("/tridharma/dashboard");
}

/**
 * Hapus HKI milik dosen yang login.
 * Satu HKI bisa dimiliki beberapa dosen (inventor bersama), jadi yang dihapus lebih dulu hanya
 * keterkaitan dosen ini. Barisnya baru ikut terhapus kalau tidak ada pemilik lain.
 */
export async function hapusHki(hkiId: number): Promise<HasilAksi> {
  const cek = await cekPemilik(hkiId);
  if (cek.error) return { ok: false, pesan: cek.error };

  try {
    await db.$transaction(async (tx) => {
      await tx.iprsDosen.deleteMany({ where: { iprs_id: hkiId, dosen_id: cek.dosenId } });
      const sisa = await tx.iprsDosen.count({ where: { iprs_id: hkiId } });
      // select { id } supaya hanya satu kolom yang diminta kembali dari database
      if (sisa === 0) await tx.iprs.delete({ where: { id: hkiId }, select: { id: true } });
    });
  } catch (err) {
    console.error("Gagal menghapus HKI:", err);
    return { ok: false, pesan: "Gagal menghapus HKI. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "hapus",
    objek: "dosen",
    detail: `HKI: ${cek.hki.judul}`.slice(0, 500),
  });
  // Sengaja TANPA revalidatePath: kalau daftar disegarkan di sini, baris (dan pop-up sukses
  // di dalamnya) langsung hilang. Penyegaran dipanggil dari tombol setelah pop-up sukses ditutup.
  return { ok: true, pesan: "HKI dihapus." };
}

/** Ubah data utama HKI milik dosen yang login (judul, tahun, tipe; susunan tim tidak diubah di sini). */
export async function ubahHki(hkiId: number, data: DataUbahHki): Promise<HasilAksi> {
  const cek = await cekPemilik(hkiId);
  if (cek.error) return { ok: false, pesan: cek.error };

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  try {
    await db.iprs.update({
      where: { id: hkiId },
      // Status, nomor permohonan, dan pemegang sengaja tidak disentuh (tidak ada di formulir).
      data: { judul: d.judul, tahun: d.tahun, jenis: d.jenis },
      select: { id: true },
    });
  } catch (err) {
    console.error("Gagal mengubah HKI:", err);
    return { ok: false, pesan: "Gagal menyimpan perubahan. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "ubah",
    objek: "dosen",
    detail: `HKI: ${d.judul}`.slice(0, 500),
  });
  segarkan();
  return { ok: true, pesan: "Perubahan disimpan." };
}

/**
 * Tambah HKI secara manual. Langsung tersimpan ke tabel `iprs` dan tampil di daftar
 * (tanpa persetujuan Kaprodi), berstatus "Didaftar". Pengaju otomatis menjadi ketua dan pemilik;
 * anggota dosen yang dipilih juga dihubungkan ke akunnya, jadi HKI-nya ikut tampil di halaman mereka.
 * Anggota mahasiswa hanya tercatat di kolom `inventor` (tabel tidak punya relasi mahasiswa).
 */
export async function tambahHki(data: DataTambahHki): Promise<HasilAksi> {
  const session = await getSession();
  if (!session) return { ok: false, pesan: "Sesi habis, silakan login lagi." };
  const perms = getTridharmaPermissions(session);
  if (!perms.canCreate || session.dosen_id == null) {
    return { ok: false, pesan: "Hanya Dosen dan Kaprodi yang terhubung ke data dosen yang bisa menambah HKI." };
  }

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  // Tipe ikut dihitung: judul dan tahun yang sama tapi tipe berbeda (mis. Hak Cipta dan Merek) dianggap HKI berbeda.
  const kunci = md5(`manual|hki|${d.jenis.toLowerCase()}|${normalJudul(d.judul)}|${d.tahun}`);

  try {
    const [semuaDosen, pengaju] = await Promise.all([
      db.dosen.findMany({ select: { id: true, nama: true, nama_normal: true } }),
      db.dosen.findUnique({ where: { id: session.dosen_id }, select: { id: true, nama: true, nama_normal: true } }),
    ]);
    if (!pengaju) return { ok: false, pesan: "Akun kamu belum terhubung ke data dosen." };

    const tim = susunTimHki(pengaju, session.name, new Map(semuaDosen.map((x) => [x.id, x])), data.anggota ?? []);
    if (!tim.ok) return { ok: false, pesan: tim.pesan };

    const hasil = await db.$transaction(async (tx) => {
      const ada = await tx.iprs.findUnique({
        where: { kunci },
        select: { id: true, iprs_dosen: { select: { dosen_id: true } } },
      });

      if (ada && ada.iprs_dosen.some((x) => x.dosen_id === pengaju.id)) {
        return { status: "sudah-ada" as const };
      }

      const hkiId =
        ada?.id ??
        (
          await tx.iprs.create({
            data: {
              kunci,
              judul: d.judul,
              jenis: d.jenis,
              tahun: d.tahun,
              status: HKI_STATUS_AWAL,
              inventor: tim.inventor,
            },
            select: { id: true },
          })
        ).id;

      await tx.iprsDosen.createMany({
        data: tim.dosenIds.map((dosenId) => ({ iprs_id: hkiId, dosen_id: dosenId })),
        skipDuplicates: true,
      });
      return { status: ada ? ("digabung" as const) : ("baru" as const) };
    });

    if (hasil.status === "sudah-ada") {
      return { ok: false, pesan: "HKI dengan judul, tipe, dan tahun ini sudah ada di daftarmu." };
    }

    await catatLog({
      userId: session.sub,
      userNama: session.name,
      modul: "7",
      aksi: "tambah",
      objek: "dosen",
      detail: `HKI: ${d.judul}`.slice(0, 500),
    });
    segarkan();
    return {
      ok: true,
      pesan:
        hasil.status === "digabung"
          ? "HKI ini sudah ada di data dosen lain, kamu ditambahkan sebagai pemilik."
          : "HKI tersimpan dan langsung tampil di daftar.",
    };
  } catch (err) {
    console.error("Gagal menambah HKI:", err);
    return { ok: false, pesan: "Gagal menyimpan HKI. Coba lagi." };
  }
}
