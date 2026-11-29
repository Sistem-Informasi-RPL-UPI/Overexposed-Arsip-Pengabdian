"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { catatLog } from "@/lib/log-aktivitas";
import { md5, normalJudul } from "@/lib/tridharma-manual";
import { TAHUN_MIN } from "@/lib/kegiatan-form";
import {
  BUKU_ISBN_MAKS,
  BUKU_JENIS_MAKS,
  BUKU_JUDUL_MAKS,
  BUKU_PENERBIT_MAKS,
  isbnValid,
} from "@/lib/buku-config";
// Penyusunan tim (ketua, anggota dosen/mahasiswa) dipakai bersama dengan halaman HKI
import { susunTimHki, type AnggotaBaru } from "@/lib/hki-config";

export type HasilAksi = { ok: boolean; pesan: string };

export type DataUbahBuku = {
  judul: string;
  tahun: number;
  jenis: string; // Buku Ajar, Monograf, dst. (kolom buku.kategori)
  penerbit: string;
  isbn: string;
};

// Ketua = pengaju (otomatis). `anggota` = anggota tambahan sesuai urutan di formulir.
export type DataTambahBuku = DataUbahBuku & { anggota: AnggotaBaru[] };

// Cek di SERVER (bukan percaya tombol di layar): harus login, role Dosen/Kaprodi,
// dan dosen_id sesi termasuk pemilik buku tersebut.
async function cekPemilik(bukuId: number) {
  const session = await getSession();
  if (!session) return { error: "Sesi habis, silakan login lagi." as const };

  const buku = await db.buku.findUnique({
    where: { id: bukuId },
    select: { id: true, judul: true, buku_dosen: { select: { dosen_id: true } } },
  });
  if (!buku) return { error: "Buku tidak ditemukan." as const };

  const perms = getTridharmaPermissions(
    session,
    buku.buku_dosen.map((x) => x.dosen_id),
  );
  if (!perms.canUpdate || session.dosen_id == null) {
    return { error: "Kamu hanya bisa mengubah atau menghapus buku milikmu sendiri." as const };
  }
  return { session, buku, dosenId: session.dosen_id };
}

const rapi = (s: string) => s.replace(/\s+/g, " ").trim();

function rapikan(d: DataUbahBuku): DataUbahBuku {
  return {
    judul: rapi(d.judul),
    tahun: d.tahun,
    jenis: rapi(d.jenis),
    penerbit: rapi(d.penerbit),
    isbn: rapi(d.isbn),
  };
}

// Validasi isian utama (dipakai tambah dan ubah). Mengembalikan pesan galat, atau null bila valid.
function validasi(d: DataUbahBuku): string | null {
  const tahunMaks = new Date().getFullYear() + 1;

  if (!d.judul || d.judul.length > BUKU_JUDUL_MAKS) return `Judul wajib diisi (maksimal ${BUKU_JUDUL_MAKS} karakter).`;
  if (!Number.isInteger(d.tahun) || d.tahun < TAHUN_MIN || d.tahun > tahunMaks) {
    return `Tahun harus berupa angka antara ${TAHUN_MIN} dan ${tahunMaks}.`;
  }
  if (!d.jenis || d.jenis.length > BUKU_JENIS_MAKS) return `Jenis buku wajib diisi (maksimal ${BUKU_JENIS_MAKS} karakter).`;
  if (!d.penerbit || d.penerbit.length > BUKU_PENERBIT_MAKS) return `Penerbit wajib diisi (maksimal ${BUKU_PENERBIT_MAKS} karakter).`;
  if (!d.isbn || d.isbn.length > BUKU_ISBN_MAKS) return `Nomor ISBN wajib diisi (maksimal ${BUKU_ISBN_MAKS} karakter).`;
  if (!isbnValid(d.isbn)) return "Nomor ISBN tidak valid. Isi angka (boleh dengan tanda hubung), misalnya 978-623-1796-52-3.";
  return null;
}

function segarkan() {
  revalidatePath("/tridharma/buku");
  revalidatePath("/tridharma/dashboard");
}

/**
 * Hapus buku milik dosen yang login.
 * Satu buku bisa dimiliki beberapa dosen (penulis bersama), jadi yang dihapus lebih dulu hanya
 * keterkaitan dosen ini. Barisnya baru ikut terhapus kalau tidak ada pemilik lain.
 */
export async function hapusBuku(bukuId: number): Promise<HasilAksi> {
  const cek = await cekPemilik(bukuId);
  if (cek.error) return { ok: false, pesan: cek.error };

  try {
    await db.$transaction(async (tx) => {
      await tx.bukuDosen.deleteMany({ where: { buku_id: bukuId, dosen_id: cek.dosenId } });
      const sisa = await tx.bukuDosen.count({ where: { buku_id: bukuId } });
      // select { id } supaya hanya satu kolom yang diminta kembali dari database
      if (sisa === 0) await tx.buku.delete({ where: { id: bukuId }, select: { id: true } });
    });
  } catch (err) {
    console.error("Gagal menghapus buku:", err);
    return { ok: false, pesan: "Gagal menghapus buku. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "hapus",
    objek: "dosen",
    detail: `Buku: ${cek.buku.judul}`.slice(0, 500),
  });
  // Sengaja TANPA revalidatePath: kalau daftar disegarkan di sini, baris (dan pop-up sukses
  // di dalamnya) langsung hilang. Penyegaran dipanggil dari tombol setelah pop-up sukses ditutup.
  return { ok: true, pesan: "Buku dihapus." };
}

/** Ubah data utama buku milik dosen yang login (judul, tahun, jenis, penerbit, ISBN; susunan tim tidak diubah di sini). */
export async function ubahBuku(bukuId: number, data: DataUbahBuku): Promise<HasilAksi> {
  const cek = await cekPemilik(bukuId);
  if (cek.error) return { ok: false, pesan: cek.error };

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  try {
    await db.buku.update({
      where: { id: bukuId },
      data: {
        judul: d.judul,
        tahun: d.tahun,
        kategori: d.jenis,
        penerbit: d.penerbit,
        isbn: d.isbn,
      },
      select: { id: true },
    });
  } catch (err) {
    console.error("Gagal mengubah buku:", err);
    return { ok: false, pesan: "Gagal menyimpan perubahan. Coba lagi." };
  }

  await catatLog({
    userId: cek.session.sub,
    userNama: cek.session.name,
    modul: "7",
    aksi: "ubah",
    objek: "dosen",
    detail: `Buku: ${d.judul}`.slice(0, 500),
  });
  segarkan();
  return { ok: true, pesan: "Perubahan disimpan." };
}

/**
 * Tambah buku secara manual. Langsung tersimpan ke tabel `buku` dan tampil di daftar (tanpa persetujuan Kaprodi).
 * Pengaju otomatis menjadi ketua (Penulis 1) dan pemilik; anggota dosen yang dipilih juga dihubungkan ke
 * akunnya, jadi bukunya ikut tampil di halaman mereka. Anggota mahasiswa hanya tercatat di kolom `penulis`
 * (tabel tidak punya relasi mahasiswa).
 */
export async function tambahBuku(data: DataTambahBuku): Promise<HasilAksi> {
  const session = await getSession();
  if (!session) return { ok: false, pesan: "Sesi habis, silakan login lagi." };
  const perms = getTridharmaPermissions(session);
  if (!perms.canCreate || session.dosen_id == null) {
    return { ok: false, pesan: "Hanya Dosen dan Kaprodi yang terhubung ke data dosen yang bisa menambah buku." };
  }

  const d = rapikan(data);
  const galat = validasi(d);
  if (galat) return { ok: false, pesan: galat };

  const kunci = md5(`manual|buku|${normalJudul(d.judul)}|${d.tahun}`);

  try {
    const [semuaDosen, pengaju] = await Promise.all([
      db.dosen.findMany({ select: { id: true, nama: true, nama_normal: true } }),
      db.dosen.findUnique({ where: { id: session.dosen_id }, select: { id: true, nama: true, nama_normal: true } }),
    ]);
    if (!pengaju) return { ok: false, pesan: "Akun kamu belum terhubung ke data dosen." };

    const tim = susunTimHki(pengaju, session.name, new Map(semuaDosen.map((x) => [x.id, x])), data.anggota ?? []);
    if (!tim.ok) return { ok: false, pesan: tim.pesan };

    const hasil = await db.$transaction(async (tx) => {
      const ada = await tx.buku.findUnique({
        where: { kunci },
        select: { id: true, buku_dosen: { select: { dosen_id: true } } },
      });

      if (ada && ada.buku_dosen.some((x) => x.dosen_id === pengaju.id)) {
        return { status: "sudah-ada" as const };
      }

      const bukuId =
        ada?.id ??
        (
          await tx.buku.create({
            data: {
              kunci,
              judul: d.judul,
              kategori: d.jenis,
              penulis: tim.inventor,
              penerbit: d.penerbit,
              tahun: d.tahun,
              isbn: d.isbn,
            },
            select: { id: true },
          })
        ).id;

      await tx.bukuDosen.createMany({
        data: tim.dosenIds.map((dosenId) => ({ buku_id: bukuId, dosen_id: dosenId })),
        skipDuplicates: true,
      });
      return { status: ada ? ("digabung" as const) : ("baru" as const) };
    });

    if (hasil.status === "sudah-ada") {
      return { ok: false, pesan: "Buku dengan judul dan tahun ini sudah ada di daftarmu." };
    }

    await catatLog({
      userId: session.sub,
      userNama: session.name,
      modul: "7",
      aksi: "tambah",
      objek: "dosen",
      detail: `Buku: ${d.judul}`.slice(0, 500),
    });
    segarkan();
    return {
      ok: true,
      pesan:
        hasil.status === "digabung"
          ? "Buku ini sudah ada di data dosen lain, kamu ditambahkan sebagai penulis."
          : "Buku tersimpan dan langsung tampil di daftar.",
    };
  } catch (err) {
    console.error("Gagal menambah buku:", err);
    return { ok: false, pesan: "Gagal menyimpan buku. Coba lagi." };
  }
}
