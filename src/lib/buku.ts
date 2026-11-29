import { db } from "@/lib/db";
import { labelJenis } from "@/lib/buku-config";

export type BukuFilters = {
  q?: string;
  tahun?: number;
  jenis?: string; // jenis buku; dicocokkan tanpa membedakan huruf besar/kecil
  dosenId?: number; // kosong = semua dosen
  // Tanpa dosenId: true = hanya buku yang punya dosen terdaftar (aturan yang sama dengan dashboard Tridharma)
  hanyaAdaDosen?: boolean;
  page: number;
  pageSize: number;
};

type Dasar = Pick<BukuFilters, "dosenId" | "hanyaAdaDosen">;

// Cakupan dasar (pemilik), tanpa filter pencarian. Dipakai untuk total dan isi dropdown.
function buildScope(f: Dasar) {
  return f.dosenId
    ? { buku_dosen: { some: { dosen_id: f.dosenId } } }
    : f.hanyaAdaDosen
      ? { buku_dosen: { some: {} } }
      : {};
}

function buildWhere(f: Omit<BukuFilters, "page" | "pageSize">) {
  return {
    ...buildScope(f),
    ...(f.tahun ? { tahun: f.tahun } : {}),
    ...(f.jenis ? { kategori: { equals: f.jenis, mode: "insensitive" as const } } : {}),
    ...(f.q ? { judul: { contains: f.q, mode: "insensitive" as const } } : {}),
  };
}

export async function getBukuList(f: BukuFilters) {
  const where = buildWhere(f);
  const scope = buildScope(f);

  const [total, totalScope, items, tahunList, jenisList, dosen] = await Promise.all([
    db.buku.count({ where }),
    db.buku.count({ where: scope }),
    db.buku.findMany({
      where,
      orderBy: [{ tahun: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      select: {
        id: true,
        judul: true,
        tahun: true,
        kategori: true,
        buku_dosen: { select: { dosen: { select: { id: true, sinta_id: true } } } },
      },
    }),
    db.buku.findMany({
      where: { ...scope, tahun: { not: null } },
      distinct: ["tahun"],
      orderBy: { tahun: "desc" },
      select: { tahun: true },
    }),
    db.buku.findMany({ where: scope, distinct: ["kategori"], select: { kategori: true } }),
    f.dosenId
      ? db.dosen.findUnique({ where: { id: f.dosenId }, select: { nama: true, last_synced_at: true } })
      : null,
  ]);

  // "BUKU AJAR" (SINTA) dan "Buku Ajar" (manual) dianggap satu jenis di dropdown
  const jenisUnik = [...new Set(jenisList.map((j) => j.kategori).filter((k): k is string => !!k?.trim()).map(labelJenis))].sort();

  return {
    total,
    totalScope,
    rows: items.map((r) => {
      const byId = new Map<number, string | null>();
      for (const d of r.buku_dosen) byId.set(d.dosen.id, d.dosen.sinta_id);
      return {
        id: r.id,
        dosenIds: [...byId.keys()], // dipakai untuk cek izin edit/hapus (pemilik)
        judul: r.judul,
        tahun: r.tahun,
        jenis: r.kategori,
        // ID SINTA untuk tautan profil: dosen yang sedang dilihat dulu, lalu dosen lain di buku ini
        sintaId: (f.dosenId ? byId.get(f.dosenId) : null) ?? [...byId.values()].find((s) => !!s) ?? null,
      };
    }),
    opsi: { tahun: tahunList.map((t) => t.tahun as number), jenis: jenisUnik },
    dosen,
  };
}

// Satu buku lengkap untuk halaman edit (beserta id dosen pemiliknya)
export async function getBukuDetail(id: number) {
  const r = await db.buku.findUnique({
    where: { id },
    select: {
      id: true,
      judul: true,
      tahun: true,
      kategori: true,
      penulis: true,
      penerbit: true,
      isbn: true,
      buku_dosen: { select: { dosen_id: true, dosen: { select: { nama: true, sinta_id: true } } } },
    },
  });
  if (!r) return null;
  return {
    id: r.id,
    judul: r.judul,
    tahun: r.tahun,
    jenis: r.kategori ? labelJenis(r.kategori) : "",
    penerbit: r.penerbit ?? "",
    isbn: r.isbn ?? "",
    // Kalau kolom penulis kosong, tampilkan nama dosen yang terhubung
    penulis: r.penulis?.trim() || r.buku_dosen.map((d) => d.dosen.nama).filter(Boolean).join("; "),
    dosenIds: [...new Set(r.buku_dosen.map((d) => d.dosen_id))],
    dosen: r.buku_dosen.map((d) => ({ id: d.dosen_id, nama: d.dosen.nama, sintaId: d.dosen.sinta_id })),
  };
}
