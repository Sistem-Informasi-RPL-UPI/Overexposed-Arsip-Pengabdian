import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronDown, Eye, FolderOpen, ListFilter, Pencil, Plus, RotateCcw, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { resolveTridharmaScope } from "@/lib/tridharma-scope";
import { getHkiList } from "@/lib/hki";
import { kategoriStatus, labelStatus } from "@/lib/hki-config";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@/lib/kegiatan-config";
import { getDaftarDosen } from "@/lib/tridharma-dashboard";
import SinkronButton from "@/components/Tridharma/Publikasi/SinkronButton";
import DaftarDosen from "@/components/Tridharma/DaftarDosen";
import HapusHkiButton from "@/components/Tridharma/Hki/HapusHkiButton";
import { PageSizeSelect } from "@/components/Tridharma/Pengabdian/PengabdianControls";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Data HKI | Sistem Informasi RPL",
};

/* ---------- Konfigurasi ---------- */

const BASE_PATH = "/tridharma/hki";
const FORM_PATH = "/tridharma/hki/tambah";
const EDIT_PATH = "/tridharma/hki/edit";
const FILTER_KEYS = ["q", "tahun", "status", "jenis", "dosen", "pageSize"] as const;
// Profil penulis di SINTA; ?view=iprs membuka tab IPRs (kekayaan intelektual)
const SINTA_PROFIL = "https://sinta.kemdiktisaintek.go.id/authors/profile/";

type SearchParams = Record<string, string | string[] | undefined>;

const cardClass = "overflow-hidden rounded-xl bg-[var(--color-bg-surface)] shadow-sm";
const pageBtn =
  "rounded-lg bg-[var(--color-tint-primary)] px-3 py-1.5 text-[11px] font-bold leading-[14px] tracking-[0.44px] text-[var(--color-text-ink)]";

/* ---------- Helper ---------- */

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const toInt = (v: string | undefined) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

function buildHref(sp: SearchParams, page: number) {
  const query = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const v = first(sp[key])?.trim();
    if (v) query.set(key, v);
  }
  if (page > 1) query.set("page", String(page));
  const qs = query.toString();
  return qs ? `${BASE_PATH}?${qs}` : BASE_PATH;
}

function getPageList(current: number, total: number): (number | "...")[] {
  const set = new Set<number>([1, 2, 3, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "...")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("...");
    out.push(n);
  });
  return out;
}

/* ---------- Potongan tampilan kecil ---------- */

const STATUS_CLASS = {
  disetujui: "bg-[#d6f6e8] text-[#176f41]",
  proses: "bg-[#fdf0c9] text-[#8a5a00]",
  lain: "bg-[#ececf3] text-[#444653]",
} as const;

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-xs text-[var(--color-text-muted)]">-</span>;
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-md px-2.5 py-0.5 text-[11px] font-semibold leading-4",
        STATUS_CLASS[kategoriStatus(status)]
      )}
    >
      {labelStatus(status)}
    </span>
  );
}

function TipeBadge({ jenis }: { jenis: string | null }) {
  if (!jenis) return <span className="text-xs text-[var(--color-text-muted)]">-</span>;
  return (
    <span className="inline-block whitespace-nowrap rounded-md bg-[#8dccf1]/60 px-2.5 py-0.5 text-[11px] font-semibold leading-4 text-[#00288e]">
      {jenis}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className={cn(cardClass, "flex items-center justify-between gap-4 p-5")}>
      <div>
        <p className="text-[11px] font-bold uppercase leading-[14px] tracking-[0.44px] text-[var(--color-text-secondary)]">
          {label}
        </p>
        <p className="mt-1 font-heading text-[32px] font-bold leading-10 text-[var(--color-text-ink)]">{value}</p>
      </div>
      <span className={cn("flex size-12 items-center justify-center rounded-lg", iconClass)}>{icon}</span>
    </div>
  );
}

function FilterPill({
  label,
  name,
  defaultValue,
  children,
}: {
  label: string;
  name: string;
  defaultValue: string;
  children: React.ReactNode;
}) {
  return (
    <label className="relative flex h-10 items-center gap-2 rounded-lg bg-[var(--color-tint-primary)] pl-3 pr-8 text-sm">
      <ListFilter className="size-3.5 shrink-0 text-[var(--color-text-secondary)]" aria-hidden />
      <span className="text-xs font-semibold text-[var(--color-text-secondary)]">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue}
        aria-label={label}
        className="min-w-0 max-w-[170px] cursor-pointer appearance-none bg-transparent text-sm font-semibold text-[var(--color-text-ink)] outline-none"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-[9px] -translate-y-1/2 text-[var(--color-text-secondary)]"
        aria-hidden
      />
    </label>
  );
}

/* ---------- Tabel (dipakai di mode "semua dosen" dan mode per dosen) ---------- */

type Rows = Awaited<ReturnType<typeof getHkiList>>["rows"];
type Session = Awaited<ReturnType<typeof getSession>>;

function TabelHki({
  rows,
  startNo,
  session,
  kosong,
  headPy = "py-[22px]",
}: {
  rows: Rows;
  startNo: number;
  session: Session;
  kosong: string;
  headPy?: string;
}) {
  return (
    <Table className="min-w-[820px]">
      <TableHeader className="bg-[var(--color-tint-primary)] [&_tr]:border-0">
        <TableRow className="border-0 hover:bg-transparent">
          {["No", "Judul HKI", "Tahun", "Status", "Tipe", "Aksi"].map((h, i) => (
            <TableHead
              key={h}
              className={cn(
                "h-auto px-4 text-xs font-semibold uppercase leading-4 tracking-[0.6px] text-[var(--color-text-secondary)]",
                headPy,
                i === 0 && "w-14",
                i === 1 && "pr-6",
                i === 2 && "w-[90px]",
                i === 3 && "w-[130px]",
                i === 4 && "w-[140px]",
                i === 5 && "w-[130px] pr-6 text-right"
              )}
            >
              {h}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow className="border-0 hover:bg-transparent">
            <TableCell colSpan={6} className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
              {kosong}
            </TableCell>
          </TableRow>
        )}
        {rows.map((r, i) => {
          // Izin per baris: edit/hapus hanya untuk Dosen/Kaprodi yang menjadi pemilik HKI ini
          const rowPerms = getTridharmaPermissions(session, r.dosenIds);
          return (
            <TableRow key={r.id} className="h-[60px] border-0">
              <TableCell className="px-4 text-xs font-semibold text-[var(--color-text-ink)]">{startNo + i}</TableCell>
              <TableCell className="whitespace-normal py-5 pr-6 text-sm font-semibold leading-5 text-[var(--color-text-ink)]">
                {r.judul}
                {r.ketua && (
                  <span className="block text-xs font-normal leading-4 tracking-[0.24px] text-[var(--color-text-secondary)]">
                    Ketua: <span className="font-semibold text-[var(--color-text-ink)]">{r.ketua}</span>
                  </span>
                )}
              </TableCell>
              <TableCell className="px-4 text-xs font-semibold tracking-[0.24px] text-[var(--color-text-ink)]">
                {r.tahun ?? "-"}
              </TableCell>
              <TableCell className="px-4">
                <StatusBadge status={r.status} />
              </TableCell>
              <TableCell className="px-4">
                <TipeBadge jenis={r.jenis} />
              </TableCell>
              <TableCell className="px-6">
                <div className="flex items-center justify-end gap-1">
                  {/* Lihat di SINTA (semua role). Tanpa ID SINTA, ikonnya dinonaktifkan seperti di Penelitian */}
                  {r.sintaId ? (
                    <a
                      href={`${SINTA_PROFIL}${encodeURIComponent(r.sintaId)}?view=iprs`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka di SINTA: ${r.judul}`}
                      title="Buka di SINTA"
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "icon" }),
                        "size-8 text-[var(--color-primary-strong)] hover:bg-[var(--color-tint-secondary)]"
                      )}
                    >
                      <Eye className="size-5" />
                    </a>
                  ) : (
                    <span className="flex size-8 items-center justify-center text-[var(--color-border-strong)]" aria-hidden>
                      <Eye className="size-5" />
                    </span>
                  )}
                  {rowPerms.canUpdate && (
                    <Link
                      href={`${EDIT_PATH}?id=${r.id}`}
                      aria-label={`Edit HKI: ${r.judul}`}
                      title="Edit"
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "icon" }),
                        "size-8 text-[var(--color-text-secondary)] hover:bg-[var(--color-tint-secondary)]"
                      )}
                    >
                      <Pencil className="size-[18px]" />
                    </Link>
                  )}
                  {rowPerms.canDelete && <HapusHkiButton id={r.id} judul={r.judul} />}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/* ---------- Bagian yang butuh data (async) ---------- */

async function HkiContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const session = await getSession();

  // Aturan sama dengan Penelitian, Pengabdian, dan Publikasi:
  // Dosen & Kaprodi → data sendiri. Role lain → pilih dosen dulu (?dosen=ID).
  const { personal, dosenParam, dosenId, belumTerhubung, milikSendiri, perluPilih } = resolveTridharmaScope(
    session,
    first(sp.dosen)
  );
  const perms = getTridharmaPermissions(session);
  // Tombol tarik data SINTA hanya untuk dosen yang melihat datanya sendiri
  const bisaSinkron = personal && milikSendiri;

  const page = toInt(first(sp.page)) ?? 1;
  const pageSize = PAGE_SIZES.find((s) => s === toInt(first(sp.pageSize))) ?? DEFAULT_PAGE_SIZE;

  // Mode "pilih dosen" (Mahasiswa/Staff/Umum): tanpa filter, gabungan SEMUA dosen
  // (hanya HKI yang punya dosen terdaftar) → dipakai untuk kartu ringkasan + HKI terbaru.
  // Mode lain: sesuai filter di URL, dan hanya HKI milik dosen terpilih.
  const dataPromise = belumTerhubung
    ? Promise.resolve(null)
    : perluPilih
      ? getHkiList({ page: 1, pageSize: DEFAULT_PAGE_SIZE, hanyaAdaDosen: true })
      : getHkiList({
          q: first(sp.q)?.trim().slice(0, 100) || undefined,
          tahun: toInt(first(sp.tahun)),
          jenis: first(sp.jenis)?.trim().slice(0, 100) || undefined,
          status: first(sp.status)?.trim().slice(0, 100) || undefined,
          dosenId,
          hanyaAdaDosen: true,
          page,
          pageSize,
        });
  // Daftar dosen tampil untuk SEMUA role (sama seperti Penelitian, Pengabdian, dan Publikasi)
  const [daftarSemua, data] = await Promise.all([getDaftarDosen(), dataPromise]);
  // Dosen yang login tidak perlu muncul di daftar (datanya sudah tampil sebagai miliknya)
  const daftarDosen = daftarSemua.filter((d) => d.id !== session?.dosen_id);

  const effPageSize = perluPilih ? DEFAULT_PAGE_SIZE : pageSize;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / effPageSize)) : 1;
  const from = !data || data.total === 0 ? 0 : (page - 1) * effPageSize + 1;
  const to = data ? (page - 1) * effPageSize + data.rows.length : 0;

  return (
    <>
      {/* Header */}
      <section className={cn(cardClass, "flex flex-wrap items-center justify-between gap-4 p-6")}>
        <div>
          <h1 className="font-heading text-[28px] font-bold leading-9 tracking-[-0.7px] text-[var(--color-text-ink)]">
            Data HKI
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            {perluPilih
              ? "Pilih dosen untuk melihat HKI-nya"
              : milikSendiri
                ? "HKI milik kamu"
                : data?.dosen?.nama
                  ? `HKI ${data.dosen.nama}`
                  : "HKI dosen"}
            {personal && dosenParam !== undefined && !milikSendiri && (
              <>
                {" · "}
                <Link href={BASE_PATH} className="font-semibold text-[var(--color-primary-strong)] underline">
                  Kembali ke HKI saya
                </Link>
              </>
            )}
          </p>
        </div>

        {/* Hanya Dosen & Kaprodi (rbac: canCreate). Mahasiswa/Staff/Umum hanya melihat. */}
        {perms.canCreate && (
          <Link
            href={FORM_PATH}
            className={cn(
              buttonVariants(),
              "h-auto gap-2 rounded-lg bg-[var(--color-primary-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--color-text-inverse)] shadow-sm hover:bg-[var(--color-primary)]"
            )}
          >
            <Plus className="size-3" aria-hidden />
            Tambah HKI
          </Link>
        )}
      </section>

      {/* Kartu ringkasan */}
      {data && (
        <section className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Total Kegiatan"
            value={data.totalScope}
            icon={<FolderOpen className="size-6" aria-hidden />}
            iconClass="bg-[var(--color-tint-secondary)] text-[var(--color-primary-strong)]"
          />
          <StatCard
            label="Telah Disetujui"
            value={data.totalDisetujui}
            icon={<BadgeCheck className="size-6" aria-hidden />}
            iconClass="bg-[#d6f6e8] text-[#176f41]"
          />
        </section>
      )}

      {perluPilih ? (
        <>
          <DaftarDosen dosen={daftarDosen} hrefBase={`${BASE_PATH}?dosen=`} desc={`${daftarDosen.length} dosen`} />

          {/* HKI terbaru dari semua dosen */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--color-tint-primary)] px-4 py-3">
              <h2 className="text-base font-bold leading-6 text-[var(--color-text-ink)]">HKI Terbaru</h2>
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                {DEFAULT_PAGE_SIZE} terbaru dari {data?.totalScope ?? 0} HKI
              </p>
            </div>
            <TabelHki
              rows={data?.rows ?? []}
              startNo={1}
              session={session}
              kosong="Belum ada data HKI."
              headPy="py-4"
            />
          </section>
        </>
      ) : belumTerhubung || !data ? (
        <>
          <section className={cn(cardClass, "p-6 text-sm text-[var(--color-text-secondary)]")}>
            Akun ini belum terhubung ke data dosen, jadi HKI pribadi belum bisa ditampilkan.
          </section>

          <DaftarDosen dosen={daftarDosen} hrefBase={`${BASE_PATH}?dosen=`} desc={`${daftarDosen.length} dosen`} />
        </>
      ) : (
        <>
          <DaftarDosen dosen={daftarDosen} hrefBase={`${BASE_PATH}?dosen=`} desc={`${daftarDosen.length} dosen`} />

          {/* Filter */}
          <section className={cn(cardClass, "p-4")}>
            <form method="get" action={BASE_PATH} className="flex flex-wrap items-center gap-3">
              {dosenParam !== undefined && <input type="hidden" name="dosen" value={dosenParam} />}
              {/* Jumlah baris per halaman tetap dipakai saat filter dikirim */}
              <input type="hidden" name="pageSize" value={pageSize} />

              <div className="relative min-w-[220px] flex-1">
                <Search
                  className="pointer-events-none absolute left-[14px] top-1/2 size-[15px] -translate-y-1/2 text-[var(--color-text-muted)]"
                  aria-hidden
                />
                <input
                  type="search"
                  name="q"
                  defaultValue={first(sp.q) ?? ""}
                  placeholder="Cari judul HKI..."
                  aria-label="Cari HKI"
                  className="h-10 w-full rounded-lg border-0 bg-[var(--color-tint-primary)] pl-10 pr-4 text-sm text-[var(--color-text-ink)] outline-none placeholder:text-[var(--color-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary-strong)]/40"
                />
              </div>

              <FilterPill label="Tahun:" name="tahun" defaultValue={first(sp.tahun) ?? ""}>
                <option value="">Semua</option>
                {data.opsi.tahun.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </FilterPill>

              <FilterPill label="Status:" name="status" defaultValue={first(sp.status) ?? ""}>
                <option value="">Semua Status</option>
                {data.opsi.status.map((s) => (
                  <option key={s} value={s}>
                    {labelStatus(s)}
                  </option>
                ))}
              </FilterPill>

              <FilterPill label="Tipe:" name="jenis" defaultValue={first(sp.jenis) ?? ""}>
                <option value="">Semua Tipe</option>
                {data.opsi.jenis.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </FilterPill>

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--color-primary-strong)] px-4 text-xs font-semibold tracking-[0.24px] text-[var(--color-text-inverse)] hover:bg-[var(--color-primary)]"
              >
                <Search className="size-3.5" aria-hidden />
                Cari
              </button>

              {bisaSinkron && <SinkronButton />}

              <Link
                href={dosenParam !== undefined ? `${BASE_PATH}?dosen=${dosenParam}` : BASE_PATH}
                aria-label="Reset filter"
                title="Reset filter"
                className="inline-flex size-10 items-center justify-center rounded-lg bg-[var(--color-tint-primary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-tint-secondary)]"
              >
                <RotateCcw className="size-4" aria-hidden />
              </Link>
            </form>
          </section>

          {/* Tabel */}
          <section className={cardClass}>
            <TabelHki
              rows={data.rows}
              startNo={(page - 1) * pageSize + 1}
              session={session}
              kosong="Belum ada HKI yang cocok dengan filter ini."
            />

            {/* Footer: info jumlah, baris per halaman, dan paginasi */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--color-tint-primary)]/70 px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-3 text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                <p>
                  Menampilkan {from} - {to} dari {data.total} data
                </p>
                <span className="size-1 rounded-full bg-[var(--color-text-muted)]" aria-hidden />
                <label className="flex items-center gap-2">
                  Baris per halaman:
                  <PageSizeSelect value={pageSize} />
                </label>
              </div>

              <nav aria-label="Halaman" className="flex items-center gap-1">
                {page > 1 ? (
                  <Link href={buildHref(sp, page - 1)} className={cn(pageBtn, "hover:bg-[var(--color-tint-secondary)]")}>
                    ‹ Sebelumnya
                  </Link>
                ) : (
                  <span className={cn(pageBtn, "opacity-50")}>‹ Sebelumnya</span>
                )}
                <div className="flex items-center gap-1 px-1">
                  {getPageList(page, totalPages).map((n, i) =>
                    n === "..." ? (
                      <span key={`gap-${i}`} className="w-6 text-center text-[13px] text-[var(--color-text-muted)]">
                        ...
                      </span>
                    ) : (
                      <Link
                        key={n}
                        href={buildHref(sp, n)}
                        aria-current={n === page ? "page" : undefined}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-lg text-xs font-semibold tracking-[0.24px]",
                          n === page
                            ? "bg-[var(--color-primary-strong)] text-[var(--color-text-inverse)]"
                            : "bg-[var(--color-tint-primary)] text-[var(--color-text-ink)] hover:bg-[var(--color-tint-secondary)]"
                        )}
                      >
                        {n}
                      </Link>
                    )
                  )}
                </div>
                {page < totalPages ? (
                  <Link href={buildHref(sp, page + 1)} className={cn(pageBtn, "hover:bg-[var(--color-tint-secondary)]")}>
                    Selanjutnya ›
                  </Link>
                ) : (
                  <span className={cn(pageBtn, "opacity-50")}>Selanjutnya ›</span>
                )}
              </nav>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function HkiSkeleton() {
  return (
    <>
      <div className="h-[100px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[100px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[400px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
    </>
  );
}

/* ---------- Halaman ---------- */

export default function HkiPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex flex-col gap-6 px-6 pt-4">
        <Suspense fallback={<HkiSkeleton />}>
          <HkiContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
