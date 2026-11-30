import { db } from "@/lib/db";
import { kategoriStatus } from "@/lib/hki-config";

export type HkiFilters = {
  q?: string;
  tahun?: number;
  jenis?: string; // tipe HKI: Hak Cipta, Merek, dst.
  status?: string; // nilai persis kolom iprs.status
  dosenId?: number; // kosong = semua dosen
  // Tanpa dosenId: true = hanya HKI yang punya dosen terdaftar (aturan yang sama dengan dashboard Tridharma)
  hanyaAdaDosen?: boolean;
  page: number;
  pageSize: number;
};

type Dasar = Pick<HkiFilters, "dosenId" | "hanyaAdaDosen">;

// Cakupan dasar (pemilik), tanpa filter pencarian. Dipakai untuk total, kartu ringkasan, dan isi dropdown.
function buildScope(f: Dasar) {
  return f.dosenId
    ? { iprs_dosen: { some: { dosen_id: f.dosenId } } }
    : f.hanyaAdaDosen
      ? { iprs_dosen: { some: {} } }
      : {};
}

function buildWhere(f: Omit<HkiFilters, "page" | "pageSize">) {
  return {
    ...buildScope(f),
    ...(f.tahun ? { tahun: f.tahun } : {}),
    ...(f.jenis ? { jenis: f.jenis } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.q ? { judul: { contains: f.q, mode: "insensitive" as const } } : {}),
  };
}

export async function getHkiList(f: HkiFilters) {
  const where = buildWhere(f);
  const scope = buildScope(f);

  const [total, items, perStatus, tahunList, jenisList, dosen] = await Promise.all([
    db.iprs.count({ where }),
    db.iprs.findMany({
      where,
      orderBy: [{ tahun: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      select: {
        id: true,
        judul: true,
        tahun: true,
        jenis: true,
        status: true,
        nomor_permohonan: true,
        pemegang: true,
        inventor: true,
        iprs_dosen: { select: { dosen: { select: { id: true, nama: true, sinta_id: true } } } },
      },
    }),
    db.iprs.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
    db.iprs.findMany({
      where: { ...scope, tahun: { not: null } },
      distinct: ["tahun"],
      orderBy: { tahun: "desc" },
      select: { tahun: true },
    }),
    db.iprs.findMany({ where: scope, distinct: ["jenis"], select: { jenis: true } }),
    f.dosenId
      ? db.dosen.findUnique({ where: { id: f.dosenId }, select: { nama: true, last_synced_at: true } })
      : null,
  ]);

  const totalScope = perStatus.reduce((n, s) => n + s._count._all, 0);
  const totalDisetujui = perStatus
    .filter((s) => kategoriStatus(s.status) === "disetujui")
    .reduce((n, s) => n + s._count._all, 0);

  const unik = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort();

  return {
    total,
    totalScope,
    totalDisetujui,
    rows: items.map((r) => {
      const byId = new Map<number, { nama: string | null; sinta_id: string | null }>();
      for (const d of r.iprs_dosen) byId.set(d.dosen.id, d.dosen);

      // Ketua = inventor pertama (daftar dipisah titik koma; koma dipakai di gelar seperti "M.T.")
      const ketua = r.inventor?.split(";")[0]?.trim() || [...byId.values()][0]?.nama || null;
      // ID SINTA untuk tautan profil: dosen yang sedang dilihat dulu, lalu dosen lain di HKI ini
      const sintaId =
        (f.dosenId ? byId.get(f.dosenId)?.sinta_id : null) ?? [...byId.values()].find((d) => d.sinta_id)?.sinta_id ?? null;

      return {
        id: r.id,
        dosenIds: [...byId.keys()], // dipakai untuk cek izin edit/hapus (pemilik)
        judul: r.judul,
        tahun: r.tahun,
        jenis: r.jenis,
        status: r.status,
        nomorPermohonan: r.nomor_permohonan,
        pemegang: r.pemegang,
        ketua,
        sintaId,
      };
    }),
    opsi: {
      tahun: tahunList.map((t) => t.tahun as number),
      jenis: unik(jenisList.map((j) => j.jenis)),
      status: unik(perStatus.map((s) => s.status)),
    },
    dosen,
  };
}

// Satu HKI lengkap untuk halaman edit (beserta id dosen pemiliknya)
export async function getHkiDetail(id: number) {
  const r = await db.iprs.findUnique({
    where: { id },
    select: {
      id: true,
      judul: true,
      tahun: true,
      jenis: true,
      status: true,
      nomor_permohonan: true,
      pemegang: true,
      inventor: true,
      iprs_dosen: { select: { dosen_id: true, dosen: { select: { nama: true, sinta_id: true } } } },
    },
  });
  if (!r) return null;
  return {
    id: r.id,
    judul: r.judul,
    tahun: r.tahun,
    jenis: r.jenis ?? "",
    status: r.status ?? "",
    nomorPermohonan: r.nomor_permohonan ?? "",
    pemegang: r.pemegang ?? "",
    // Kalau kolom inventor kosong, tampilkan nama dosen yang terhubung
    inventor: r.inventor?.trim() || r.iprs_dosen.map((d) => d.dosen.nama).filter(Boolean).join("; "),
    dosenIds: [...new Set(r.iprs_dosen.map((d) => d.dosen_id))],
    dosen: r.iprs_dosen.map((d) => ({ id: d.dosen_id, nama: d.dosen.nama, sintaId: d.dosen.sinta_id })),
  };
}

// Profil dosen pengusul untuk formulir (kartu Ketua dan kolom Program Studi)
export async function getProfilPengusul(dosenId: number) {
  return db.dosen.findUnique({ where: { id: dosenId }, select: { nama: true, departemen: true, sinta_id: true } });
}

// Pilihan anggota dosen di formulir
export async function getDosenPilihan() {
  const rows = await db.dosen.findMany({
    where: { nama: { not: null } },
    orderBy: { nama: "asc" },
    select: { id: true, nama: true, sinta_id: true },
  });
  return rows.map((d) => ({ id: d.id, nama: d.nama as string, sintaId: d.sinta_id }));
}
