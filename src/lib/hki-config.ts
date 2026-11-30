// Aman diimpor dari komponen client (tidak menyentuh database).
import { PENULIS_MAKS, normalisasiNama } from "@/lib/kegiatan-form";

export const HKI_JUDUL_MAKS = 500;
export const HKI_JENIS_MAKS = 100; // sama dengan iprs.jenis (VarChar 100)
export const HKI_NAMA_MAKS = 150;
export const HKI_NIM_MAKS = 20;
// HKI yang diinput manual belum melewati verifikasi, jadi statusnya "Didaftar" (kuning di daftar).
export const HKI_STATUS_AWAL = "Didaftar";

// Pilihan Tipe HKI di formulir.
export const HKI_TIPE_SARAN = [
  "Hak Cipta",
  "Paten",
  "Paten Sederhana",
  "Merek",
  "Desain Industri",
  "Rahasia Dagang",
  "Desain Tata Letak Sirkuit Terpadu",
  "Perlindungan Varietas Tanaman",
];

export type KategoriStatus = "disetujui" | "proses" | "lain";

/**
 * Mengelompokkan status HKI (nilai bebas dari SINTA atau input manual) untuk warna badge
 * dan hitungan "Telah Disetujui". Kolom iprs.status berupa teks bebas, jadi dikenali lewat kata kunci.
 */
export function kategoriStatus(status: string | null | undefined): KategoriStatus {
  const s = (status ?? "").trim();
  if (!s) return "lain";
  if (/tidak|tolak|reject|batal|expired|kedaluwarsa/i.test(s)) return "lain";
  if (/grant|diterima|disetujui|setuju|dikabul|disahkan|approved|accepted/i.test(s)) return "disetujui";
  if (/daftar|regist|diajukan|ajukan|submit|proses|publish|diumumkan|review|permohonan|pending/i.test(s)) return "proses";
  return "lain";
}

/** Teks status yang ditampilkan: istilah SINTA umum diterjemahkan, selebihnya apa adanya. */
export function labelStatus(status: string | null | undefined): string {
  const s = (status ?? "").trim();
  if (!s) return "-";
  if (/^granted$/i.test(s)) return "Diterima";
  if (/^registered$/i.test(s)) return "Didaftar";
  return s;
}

/* ---------- Tim HKI ---------- */

// Anggota yang dikirim dari formulir: dosen dipilih dari daftar (tertaut ke akunnya), mahasiswa ditulis manual.
export type AnggotaBaru = { tipe: "dosen"; dosenId: number } | { tipe: "mahasiswa"; nama: string; nim?: string };

const bersihNama = (s: string) => s.replace(/;/g, ",").replace(/\s+/g, " ").trim().slice(0, HKI_NAMA_MAKS);

/**
 * Menyusun tim: pengaju selalu ketua (urutan pertama), lalu anggota sesuai urutan.
 * Hasilnya `inventor` (teks dipisah titik koma, mahasiswa ditulis "Nama (NIM 123)") dan daftar id dosen yang tertaut.
 */
export function susunTimHki(
  pengaju: { id: number; nama: string | null },
  namaSesi: string,
  dosenById: Map<number, { id: number; nama: string | null }>,
  anggota: AnggotaBaru[],
): { ok: true; inventor: string; dosenIds: number[] } | { ok: false; pesan: string } {
  const nama: string[] = [bersihNama(pengaju.nama ?? namaSesi)];
  const dosenIds: number[] = [pengaju.id];
  const terpakai = new Set<string>([nama[0].toLowerCase()]);

  for (const a of anggota) {
    if (a.tipe === "dosen") {
      const d = dosenById.get(a.dosenId);
      if (!d || !d.nama) return { ok: false, pesan: "Anggota dosen tidak ditemukan di data dosen." };
      if (dosenIds.includes(d.id)) continue; // sudah ada (mis. pengaju dipilih lagi)
      dosenIds.push(d.id);
      const n = bersihNama(d.nama);
      terpakai.add(n.toLowerCase());
      nama.push(n);
      continue;
    }

    const n = bersihNama(a.nama);
    if (!n) return { ok: false, pesan: "Nama mahasiswa wajib diisi." };
    const nim = (a.nim ?? "").trim();
    if (nim && !/^[A-Za-z0-9./-]{1,20}$/.test(nim)) {
      return { ok: false, pesan: `NIM hanya boleh huruf/angka dan maksimal ${HKI_NIM_MAKS} karakter.` };
    }
    const teks = nim ? `${n} (NIM ${nim})` : n;
    if (terpakai.has(teks.toLowerCase())) continue;
    terpakai.add(teks.toLowerCase());
    nama.push(teks);
  }

  if (nama.length > PENULIS_MAKS) return { ok: false, pesan: `Tim maksimal ${PENULIS_MAKS} orang.` };
  return { ok: true, inventor: nama.join("; "), dosenIds };
}

export type TimTampil = { tipe: "dosen" | "mahasiswa" | "lain"; nama: string; sintaId: string | null; nim: string | null };

/** Mengurai kolom `inventor` menjadi daftar tim untuk ditampilkan (urutan pertama = ketua). */
export function uraiTim(inventor: string, dosenTerhubung: { nama: string | null; sintaId: string | null }[]): TimTampil[] {
  const peta = new Map<string, { sintaId: string | null }>();
  for (const d of dosenTerhubung) if (d.nama) peta.set(normalisasiNama(d.nama), d);

  return inventor
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((teks): TimTampil => {
      const m = teks.match(/\(\s*NIM[:\s]*([^)]+?)\s*\)\s*$/i);
      if (m) return { tipe: "mahasiswa", nama: teks.replace(m[0], "").trim(), sintaId: null, nim: m[1] };
      const d = peta.get(normalisasiNama(teks));
      return d ? { tipe: "dosen", nama: teks, sintaId: d.sintaId, nim: null } : { tipe: "lain", nama: teks, sintaId: null, nim: null };
    });
}
