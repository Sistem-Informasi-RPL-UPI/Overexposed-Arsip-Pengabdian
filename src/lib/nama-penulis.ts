import { normNama } from "@/lib/kunci";

/** Kata nama tanpa urutan, supaya "Anggraini, Dian" dikenali sama dengan "Dian Anggraini". */
const kunciKata = (nama: string) => normNama(nama).split(" ").filter(Boolean).sort().join(" ");

function sudahAda(teks: string, nama: string): boolean {
  const target = kunciKata(nama);
  const perTitikKoma = teks.split(";");
  const perKoma = teks.split(/[;,]/);
  // Pasangan bersebelahan menangkap "Nama Belakang, Nama Depan" di teks yang dipisah koma.
  const pasangan = perKoma.slice(1).map((bagian, i) => `${perKoma[i]} ${bagian}`);
  return [...perTitikKoma, ...perKoma, ...pasangan].some((bagian) => kunciKata(bagian) === target);
}

/**
 * Menambahkan nama dosen di akhir teks nama (penulis atau inventor) saat dia ditautkan ke data yang sudah ada
 * (PRD 5.7). Pemisah mengikuti teks yang ada. Mengembalikan null bila teks tidak perlu diubah.
 */
export function tambahNamaKeTeks(teks: string | null | undefined, nama: string | null | undefined): string | null {
  const bersih = (nama ?? "").replace(/;/g, " ").replace(/\s+/g, " ").trim();
  if (!normNama(bersih)) return null;

  const lama = (teks ?? "").trim().replace(/[;,\s]+$/, "");
  if (!lama) return bersih;
  if (sudahAda(lama, bersih)) return null;

  const pemisah = !lama.includes(";") && lama.includes(",") ? "," : ";";
  // Di teks berpemisah koma, gelar setelah koma akan terbaca sebagai nama lain.
  const tambahan = pemisah === "," ? bersih.split(",")[0].trim() : bersih;
  return `${lama}${pemisah} ${tambahan}`;
}
