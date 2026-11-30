import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, Plus, RotateCcw, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { resolveTridharmaScope } from "@/lib/tridharma-scope";
import { getKegiatanList, PAGE_SIZE, rupiah } from "@/lib/penelitian";
import { getDaftarDosen } from "@/lib/tridharma-dashboard";
import DataTable, { type DataTableColumn } from "@/components/Arsip/DataTable";
import KegiatanChart from "@/components/Tridharma/Penelitian/PenelitianCharts";
import DaftarDosen from "@/components/Tridharma/DaftarDosen";
import HapusPenelitianButton from "@/components/Tridharma/Penelitian/HapusPenelitianButton";
import {
  buildTridharmaHref,
  firstParam,
  hasActiveTridharmaFilter,
  SINTA_AUTHOR_PROFILE_URL,
  toPositiveInt,
  tridharmaCardClass,
  TridharmaFilterBar,
  TridharmaPageHeader,
  TridharmaRowActions,
  TridharmaUnlinkedSection,
  type TridharmaSearchParams,
} from "@/components/Tridharma/TridharmaPageComponents";
import { buttonVariants } from "@/components/ui/button";

const BASE_PATH = "/tridharma/penelitian";
const FORM_PATH = "/tridharma/penelitian/formulir";
const FILTER_KEYS = ["q", "tahun", "skema", "dosen"] as const;
const ACTIVE_FILTER_KEYS = ["q", "tahun", "skema"] as const;

type PenelitianRow = Awaited<ReturnType<typeof getKegiatanList>>["rows"][number];
type Session = Awaited<ReturnType<typeof getSession>>;

function getPenelitianColumns(
  startNo: number,
  session: Session,
): DataTableColumn<PenelitianRow>[] {
  return [
    {
      key: "no",
      header: "No",
      headerClassName: "w-14",
      cellClassName: "text-xs font-semibold text-[var(--color-text-ink)]",
      render: (_, i) => startNo + i,
    },
    {
      key: "judul",
      header: "Judul Penelitian",
      cellClassName:
        "whitespace-normal py-5 pr-6 text-sm font-semibold leading-5 text-[var(--color-text-ink)]",
      render: (r) => (
        <>
          {r.judul}
          {r.ketua && (
            <span className="block text-xs font-normal leading-4 tracking-[0.24px] text-[var(--color-text-secondary)]">
              Ketua:{" "}
              <span className="font-semibold text-[var(--color-text-ink)]">
                {r.ketua}
              </span>
            </span>
          )}
        </>
      ),
    },
    {
      key: "tahun",
      header: "Tahun",
      headerClassName: "w-[90px]",
      cellClassName:
        "text-xs font-semibold tracking-[0.24px] text-[var(--color-text-ink)]",
      render: (r) => r.tahun ?? "-",
    },
    {
      key: "skema",
      header: "Skema",
      render: (r) =>
        r.skema ? (
          <span className="inline-block rounded-md bg-[var(--color-tint-secondary)] px-2.5 py-1 text-[11px] font-bold leading-[14px] tracking-[0.44px] text-[var(--color-primary-strong)]">
            {r.skema}
          </span>
        ) : (
          <span className="text-xs text-[var(--color-text-muted)]">-</span>
        ),
    },
    {
      key: "dana",
      header: "Dana",
      cellClassName:
        "whitespace-nowrap text-xs font-semibold tracking-[0.24px] text-[var(--color-text-secondary)]",
      render: (r) => rupiah(r.dana),
    },
    {
      key: "aksi",
      header: "Aksi",
      align: "right",
      headerClassName: "w-[130px]",
      render: (r) => {
        const rowPerms = getTridharmaPermissions(session, r.dosenIds);
        return (
          <TridharmaRowActions
            externalUrl={
              r.sintaId
                ? `${SINTA_AUTHOR_PROFILE_URL}${encodeURIComponent(
                    r.sintaId,
                  )}?view=researches`
                : null
            }
            externalLabel={`Buka di SINTA: ${r.judul}`}
            canUpdate={rowPerms.canUpdate}
            editHref={`${FORM_PATH}?id=${r.id}`}
            editLabel={`Edit penelitian: ${r.judul}`}
            deleteSlot={
              rowPerms.canDelete ? (
                <HapusPenelitianButton id={r.id} judul={r.judul} />
              ) : null
            }
          />
        );
      },
    },
  ];
}

async function PenelitianContent({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
  const sp = await searchParams;
  const session = await getSession();

  const {
    personal,
    dosenParam,
    dosenId,
    belumTerhubung,
    milikSendiri,
    perluPilih,
  } = resolveTridharmaScope(session, firstParam(sp.dosen));
  const perms = getTridharmaPermissions(session);
  const bisaSinkron = personal && milikSendiri;

  const page = toPositiveInt(firstParam(sp.page)) ?? 1;
  const dataPromise = belumTerhubung
    ? Promise.resolve(null)
    : perluPilih
      ? getKegiatanList({ jenis: "penelitian", page: 1 })
      : getKegiatanList({
          jenis: "penelitian",
          q: firstParam(sp.q)?.trim().slice(0, 100) || undefined,
          tahun: toPositiveInt(firstParam(sp.tahun)),
          skema: firstParam(sp.skema)?.trim() || undefined,
          dosenId,
          page,
        });

  const [daftarSemua, data] = await Promise.all([
    getDaftarDosen(),
    dataPromise,
  ]);
  const daftarDosen = daftarSemua.filter((d) => d.id !== session?.dosen_id);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const from = !data || data.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = data ? (page - 1) * PAGE_SIZE + data.rows.length : 0;
  const hasFilter = hasActiveTridharmaFilter(sp, ACTIVE_FILTER_KEYS);
  const resetHref =
    dosenParam !== undefined ? `${BASE_PATH}?dosen=${dosenParam}` : BASE_PATH;

  return (
    <>
      <TridharmaPageHeader
        title="Data Penelitian"
        subtitle={
          perluPilih
            ? "Pilih dosen untuk melihat penelitiannya"
            : milikSendiri
              ? "Penelitian milik kamu"
              : data?.dosen?.nama
                ? `Penelitian ${data.dosen.nama}`
                : "Penelitian dosen"
        }
        basePath={BASE_PATH}
        showBackToOwnLink={
          personal && dosenParam !== undefined && !milikSendiri
        }
        backToOwnLabel="Kembali ke penelitian saya"
        totalBadge={
          data
            ? {
                icon: <BookOpen className="size-5" aria-hidden />,
                label: "Total Penelitian",
                valueText: `${data.totalScope} Proposal & Laporan`,
              }
            : undefined
        }
        createAction={
          perms.canCreate
            ? { href: FORM_PATH, label: "Tambah Penelitian" }
            : undefined
        }
      />

      {perluPilih ? (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah penelitian per tahun (seluruh dosen)
            </h2>
            <KegiatanChart data={data?.grafik ?? []} label="penelitian" />
          </section>

          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[860px]"
            icon={
              <BookOpen
                className="size-4 text-[var(--color-primary-strong)]"
                aria-hidden
              />
            }
            title="Penelitian Terbaru"
            headerActions={
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                {PAGE_SIZE} terbaru dari {data?.totalScope ?? 0} penelitian
              </p>
            }
            columns={getPenelitianColumns(1, session)}
            data={data?.rows ?? []}
            getRowKey={(r) => r.id}
            emptyState={{
              icon: <BookOpen className="size-6" aria-hidden />,
              title: "Belum ada data penelitian tercatat",
              description:
                "Kegiatan penelitian dari seluruh dosen Program Studi RPL akan tampil di sini.",
            }}
          />
        </>
      ) : belumTerhubung || !data ? (
        <TridharmaUnlinkedSection
          entityLabel="penelitian"
          daftarDosen={daftarDosen}
          basePath={BASE_PATH}
        />
      ) : (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah penelitian per tahun
            </h2>
            <KegiatanChart data={data.grafik} label="penelitian" />
          </section>

          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[860px]"
            topContent={
              <TridharmaFilterBar
                basePath={BASE_PATH}
                searchPlaceholder="Cari judul penelitian..."
                searchAriaLabel="Cari penelitian"
                searchDefaultValue={firstParam(sp.q) ?? ""}
                hiddenInputs={{ dosen: dosenParam }}
                selectFilters={[
                  {
                    name: "tahun",
                    label: "Tahun:",
                    allLabel: "Semua Tahun",
                    defaultValue: firstParam(sp.tahun) ?? "",
                    options: data.opsi.tahun.map((t) => ({
                      value: String(t),
                      label: String(t),
                    })),
                  },
                  {
                    name: "skema",
                    label: "Skema:",
                    allLabel: "Semua Skema",
                    defaultValue: firstParam(sp.skema) ?? "",
                    options: data.opsi.skema.map((s) => ({
                      value: s,
                      label: s,
                    })),
                  },
                ]}
                bisaSinkron={bisaSinkron}
                resetHref={resetHref}
                summary={{
                  from,
                  to,
                  total: data.total,
                  entityLabel: "penelitian",
                  showSyncInfo: Boolean(data.dosen),
                  lastSyncedAt: data.dosen?.last_synced_at,
                }}
              />
            }
            columns={getPenelitianColumns(
              (page - 1) * PAGE_SIZE + 1,
              session,
            )}
            data={data.rows}
            getRowKey={(r) => r.id}
            emptyState={
              hasFilter
                ? {
                    icon: <Search className="size-6" aria-hidden />,
                    title: "Penelitian tidak ditemukan",
                    description:
                      "Tidak ada data penelitian yang cocok dengan kata kunci atau filter yang dipilih.",
                    action: (
                      <Link
                        href={resetHref}
                        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#eaedff] px-4 py-2 text-xs font-semibold text-[#131b2e] hover:bg-[#dde1ff]"
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Reset Pencarian & Filter
                      </Link>
                    ),
                  }
                : {
                    icon: <BookOpen className="size-6" aria-hidden />,
                    title: "Belum ada kegiatan penelitian tercatat",
                    description:
                      perms.canCreate && milikSendiri
                        ? "Tarik data otomatis dari SINTA atau tambahkan penelitian manual pertama Anda."
                        : "Belum ada data penelitian yang tercatat untuk dosen ini.",
                    action:
                      perms.canCreate && milikSendiri ? (
                        <Link
                          href={FORM_PATH}
                          className={cn(
                            buttonVariants(),
                            "h-auto min-h-[40px] gap-2 rounded-lg bg-[var(--color-primary-strong)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[var(--color-primary)]",
                          )}
                        >
                          <Plus className="size-3.5" aria-hidden />
                          Tambah Penelitian Pertama
                        </Link>
                      ) : undefined,
                  }
            }
            pagination={{
              page,
              totalPages,
              from,
              to,
              total: data.total,
              itemLabel: "penelitian",
              buildHref: (p) => buildTridharmaHref(BASE_PATH, sp, FILTER_KEYS, p),
            }}
          />
        </>
      )}
    </>
  );
}

function PenelitianSkeleton() {
  return (
    <>
      <div className="h-[100px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[420px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[400px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
    </>
  );
}

export default function PenelitianPage({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex flex-col gap-6 px-6 pt-4">
        <Suspense fallback={<PenelitianSkeleton />}>
          <PenelitianContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
