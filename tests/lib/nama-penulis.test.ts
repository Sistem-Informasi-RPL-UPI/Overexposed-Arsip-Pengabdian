import { describe, expect, it } from "vitest";
import { tambahNamaKeTeks } from "@/lib/nama-penulis";

describe("tambahNamaKeTeks", () => {
  it.each([
    ["Dian; Indira", "Citra Lestari", "Dian; Indira; Citra Lestari"],
    ["Dian, Indira", "Citra Lestari", "Dian, Indira, Citra Lestari"],
    ["Dian Anggraini", "Citra Lestari", "Dian Anggraini; Citra Lestari"],
    ["Dian; Indira ; ", "Citra", "Dian; Indira; Citra"],
    [null, "Citra Lestari", "Citra Lestari"],
    ["  ", "Citra Lestari", "Citra Lestari"],
    ["A Satu, B Dua", "Dr. Citra Lestari, M.T.", "A Satu, B Dua, Dr. Citra Lestari"],
    ["A Satu; B Dua", "Citra; Lestari", "A Satu; B Dua; Citra Lestari"],
  ])("%j ditambah %j", (teks, nama, harapan) => {
    expect(tambahNamaKeTeks(teks, nama)).toBe(harapan);
  });

  it.each([
    ["Dian Anggraini, Indira Syawanodya", "INDIRA SYAWANODYA"],
    ["Dr. Indira Syawanodya, M.Kom.; Dian", "Indira Syawanodya"],
    ["Anggraini, Dian; Budi", "Dian Anggraini"],
    ["Budi, Raditya, Muhammad", "Muhammad Raditya"],
    ["Dian", ""],
    ["Dian", null],
  ])("tidak mengubah %j untuk %j", (teks, nama) => {
    expect(tambahNamaKeTeks(teks, nama)).toBeNull();
  });
});
