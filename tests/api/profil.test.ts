import { beforeEach, describe, expect, it, vi } from "vitest";
import { sesi, USER_ID } from "../helpers/fixtures";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  db: { dosen: { findUnique: vi.fn() } },
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));

import { GET } from "@/app/api/profil/route";
import { evaluateRouteRbac } from "@/lib/rbac";

const profil = (role: string, sintaId: string | null) => ({
  data: {
    sub: USER_ID,
    nama: "Pengguna Uji",
    email: "uji@upi.edu",
    nip: null,
    role,
    sinta_id: sintaId,
  },
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/profil", () => {
  it("Dosen dengan baris dosen: sinta_id terisi, dicari lewat sub", async () => {
    mocks.getSession.mockResolvedValue(sesi("Dosen"));
    mocks.db.dosen.findUnique.mockResolvedValue({ sinta_id: "6681751" });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual(profil("Dosen", "6681751"));
    expect(mocks.db.dosen.findUnique).toHaveBeenCalledWith({
      where: { user_id: USER_ID },
      select: { sinta_id: true },
    });
  });

  it("Staff Kaprodi tanpa baris dosen: sinta_id kosong", async () => {
    mocks.getSession.mockResolvedValue(sesi("Staff_Kaprodi"));
    mocks.db.dosen.findUnique.mockResolvedValue(null);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(profil("Staff_Kaprodi", null));
  });

  it("Mahasiswa: sinta_id kosong tanpa membaca tabel dosen", async () => {
    mocks.getSession.mockResolvedValue(sesi("Mahasiswa"));

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(profil("Mahasiswa", null));
    expect(mocks.db.dosen.findUnique).not.toHaveBeenCalled();
  });

  it("401 tanpa sesi", async () => {
    mocks.getSession.mockResolvedValue(null);

    const res = await GET();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: "Silakan login terlebih dahulu." });
    expect(mocks.db.dosen.findUnique).not.toHaveBeenCalled();
  });

  it("500 bila database gagal, tanpa membocorkan galat", async () => {
    mocks.getSession.mockResolvedValue(sesi("Dosen"));
    mocks.db.dosen.findUnique.mockRejectedValue(new Error("koneksi putus"));

    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ message: "Gagal mengambil data profil." });
  });
});

describe("hak akses /api/profil di proxy", () => {
  it.each(["Dosen", "Kaprodi", "Staff_Kaprodi", "Admin", "Mahasiswa"])("%s diizinkan", (role) => {
    expect(evaluateRouteRbac("/api/profil", "GET", sesi(role)).allowed).toBe(true);
  });

  it("tanpa login ditolak", () => {
    const hasil = evaluateRouteRbac("/api/profil", "GET", null);
    expect(hasil.allowed).toBe(false);
    expect(hasil.allowed ? null : hasil.reason).toBe("unauthenticated");
  });
});
