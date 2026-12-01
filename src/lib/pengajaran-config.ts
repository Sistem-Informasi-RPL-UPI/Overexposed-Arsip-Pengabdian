// Konstanta dan tipe pengajaran yang aman dipakai di Client Component (PRD 5.4).

export type Semester = "Ganjil" | "Genap";
export type JenisBerkas =
  | "RPS"
  | "Slide"
  | "UTS"
  | "UAS"
  | "Kuis"
  | "Presensi"
  | "Nilai"
  | "Modul";

export const SEMESTER_OPSI: Semester[] = ["Ganjil", "Genap"];
export const JENIS_BERKAS_OPSI: JenisBerkas[] = [
  "RPS",
  "Slide",
  "UTS",
  "UAS",
  "Kuis",
  "Presensi",
  "Nilai",
  "Modul",
];

/** Tahun ajaran saat ini, mis. "2026/2027" untuk Juli 2026 ke atas. */
export function tahunAjaranSekarang(now = new Date()): string {
  const y = now.getFullYear();
  const awal = now.getMonth() >= 6 ? y : y - 1;
  return `${awal}/${awal + 1}`;
}
