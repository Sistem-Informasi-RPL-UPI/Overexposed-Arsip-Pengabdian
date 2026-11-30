import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  ClipboardCheck,
  FolderOpen,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { resolveTridharmaScope } from "@/lib/tridharma-scope";
import { getHkiList } from "@/lib/hki";
import { kategoriStatus, labelStatus } from "@/lib/hki-config";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@/lib/kegiatan-config";
import { getDaftarDosen } from "@/lib/tridharma-dashboard";
import DataTable, { type DataTableColumn } from "@/components/Arsip/DataTable";
import DaftarDosen from "@/components/Tridharma/DaftarDosen";
import HapusHkiButton from "@/components/Tridharma/Hki/HapusHkiButton";
import { PageSizeSelect } from "@/components/Tridharma/Pengabdian/PengabdianControls";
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

export const metadata: Metadata = {
  title: "Data HKI | Sistem Informasi RPL",
};

const BASE_PATH = "/tridharma/hki";
const FORM_PATH = "/tridharma/hki/tambah";
const EDIT_PATH = "/tridharma/hki/edit";
const FILTER_KEYS = ["q", "tahun", "status", "jenis", "dosen", "pageSize"] as const;
const ACTIVE_FILTER_KEYS = ["q", "tahun", "status", "jenis"] as const;

type HkiRow = Awaited<ReturnType<typeof getHkiList>>["rows"][number];
type Session = Awaited<ReturnType<typeof getSession>>;

const STATUS_CLASS = {
  disetujui: "bg-[#d6f6e8] text-[#176f41]",
  proses: "bg-[#fdf0c9] text-[#8a5a00]",
  lain: "bg-[#ececf3] text-[#444653]",
} as const;

function StatusBadge({ status }: { status: string | null }) {
  if (!status) {
    return <span className="text-xs text-[var(--color-text-muted)]">-</span>;
  }
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-md px-2.5 py-0.5 text-[11px] font-semibold leading-4",
        STATUS_CLASS[kategoriStatus(status)],
      )}
    >
      {labelStatus(status)}
    </span>
  );
}

function TipeBadge({ jenis }: { jenis: string | null }) {
  if (!jenis) {
    return <span className="text-xs text-[var(--color-text-muted)]">-</span>;
  }
  return (
    <span className="inline-block whitespace-nowrap rounded-md bg-[#8dccf1]/60 px-2.5 py-0.5 text-[11px] font-semibold leading-4 text-[#00288e]">
      {jenis}
    </span>
  );
}

function SummaryCard({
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
    <div
      className={cn(
        tridharmaCardClass,
        "flex items-center justify-between gap-4 p-5",
      )}
    >
      <div>
        <p className="text-[11px] font-bold uppercase leading-[14px] tracking-[0.44px] text-[var(--color-text-secondary)]">
          {label}
        </p>
        <p className="mt-1 font-heading text-[32px] font-bold leading-10 text-[var(--color-text-ink)]">
          {value}
        </p>
      </div>
      <span
        className={cn(
          "flex size-12 items-center justify-center rounded-lg",
          iconClass,
        )}
      >
        {icon}
      </span>
    </div>
  );
}

function getHkiColumns(
  startNo: number,
  session: Session,
): DataTableColumn<HkiRow>[] {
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
      header: "Judul HKI",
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
      key: "status",
      header: "Status",
      headerClassName: "w-[130px]",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "jenis",
      header: "Tipe",
      headerClassName: "w-[140px]",
      render: (r) => <TipeBadge jenis={r.jenis} />,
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
                  )}?view=iprs`
                : null
            }
            externalLabel={`Buka di SINTA: ${r.judul}`}
            canUpdate={rowPerms.canUpdate}
            editHref={`${EDIT_PATH}?id=${r.id}`}
            editLabel={`Edit HKI: ${r.judul}`}
            deleteSlot={
              rowPerms.canDelete ? (
                <HapusHkiButton id={r.id} judul={r.judul} />
              ) : null
            }
          />
        );
      },
    },
  ];
}

async function HkiContent({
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
  const pageSize =
    PAGE_SIZES.find((s) => s === toPositiveInt(firstParam(sp.pageSize))) ??
    DEFAULT_PAGE_SIZE;

  const dataPromise = belumTerhubung
    ? Promise.resolve(null)
    : perluPilih
      ? getHkiList({
          page: 1,
          pageSize: DEFAULT_PAGE_SIZE,
          hanyaAdaDosen: true,
        })
      : getHkiList({
          q: firstParam(sp.q)?.trim().slice(0, 100) || undefined,
          tahun: toPositiveInt(firstParam(sp.tahun)),
          jenis: firstParam(sp.jenis)?.trim().slice(0, 100) || undefined,
          status: firstParam(sp.status)?.trim().slice(0, 100) || undefined,
          dosenId,
          hanyaAdaDosen: true,
          page,
          pageSize,
        });

  const [daftarSemua, data] = await Promise.all([
    getDaftarDosen(),
    dataPromise,
  ]);
  const daftarDosen = daftarSemua.filter((d) => d.id !== session?.dosen_id);

  const effPageSize = perluPilih ? DEFAULT_PAGE_SIZE : pageSize;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / effPageSize))
    : 1;
  const from = !data || data.total === 0 ? 0 : (page - 1) * effPageSize + 1;
  const to = data ? (page - 1) * effPageSize + data.rows.length : 0;
  const hasFilter = hasActiveTridharmaFilter(sp, ACTIVE_FILTER_KEYS);
  const resetHref =
    dosenParam !== undefined ? `${BASE_PATH}?dosen=${dosenParam}` : BASE_PATH;

  return (
    <>
      <TridharmaPageHeader
        title="Data HKI"
        subtitle={
          perluPilih
            ? "Pilih dosen untuk melihat HKI-nya"
            : milikSendiri
              ? "HKI milik kamu"
              : data?.dosen?.nama
                ? `HKI ${data.dosen.nama}`
                : "HKI dosen"
        }
        basePath={BASE_PATH}
        showBackToOwnLink={
          personal && dosenParam !== undefined && !milikSendiri
        }
        backToOwnLabel="Kembali ke HKI saya"
        createAction={
          perms.canCreate
            ? { href: FORM_PATH, label: "Tambah HKI" }
            : undefined
        }
      />

      {data && (
        <section className="grid gap-4 sm:grid-cols-2">
          <SummaryCard
            label="Total Kegiatan"
            value={data.totalScope}
            icon={<FolderOpen className="size-6" aria-hidden />}
            iconClass="bg-[var(--color-tint-secondary)] text-[var(--color-primary-strong)]"
          />
          <SummaryCard
            label="Telah Disetujui"
            value={data.totalDisetujui}
            icon={<BadgeCheck className="size-6" aria-hidden />}
            iconClass="bg-[#d6f6e8] text-[#176f41]"
          />
        </section>
      )}

      {perluPilih ? (
        <>
          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[820px]"
            icon={
              <ClipboardCheck
                className="size-4 text-[var(--color-primary-strong)]"
                aria-hidden
              />
            }
            title="HKI Terbaru"
            headerActions={
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                {DEFAULT_PAGE_SIZE} terbaru dari {data?.totalScope ?? 0} HKI
              </p>
            }
            columns={getHkiColumns(1, session)}
            data={data?.rows ?? []}
            getRowKey={(r) => r.id}
            emptyState={{
              icon: <ClipboardCheck className="size-6" aria-hidden />,
              title: "Belum ada data HKI tercatat",
              description:
                "Data Kekayaan Intelektual (HKI) dari seluruh dosen Program Studi RPL akan tampil di sini.",
            }}
          />
        </>
      ) : belumTerhubung || !data ? (
        <TridharmaUnlinkedSection
          entityLabel="HKI"
          daftarDosen={daftarDosen}
          basePath={BASE_PATH}
        />
      ) : (
        <>
          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[820px]"
            topContent={
              <TridharmaFilterBar
                basePath={BASE_PATH}
                searchPlaceholder="Cari judul HKI..."
                searchAriaLabel="Cari HKI"
                searchDefaultValue={firstParam(sp.q) ?? ""}
                hiddenInputs={{ dosen: dosenParam, pageSize }}
                selectFilters={[
                  {
                    name: "tahun",
                    label: "Tahun:",
                    allLabel: "Semua",
                    defaultValue: firstParam(sp.tahun) ?? "",
                    options: data.opsi.tahun.map((t) => ({
                      value: String(t),
                      label: String(t),
                    })),
                  },
                  {
                    name: "status",
                    label: "Status:",
                    allLabel: "Semua Status",
                    defaultValue: firstParam(sp.status) ?? "",
                    options: data.opsi.status.map((s) => ({
                      value: s,
                      label: labelStatus(s),
                    })),
                  },
                  {
                    name: "jenis",
                    label: "Tipe:",
                    allLabel: "Semua Tipe",
                    defaultValue: firstParam(sp.jenis) ?? "",
                    options: data.opsi.jenis.map((j) => ({
                      value: j,
                      label: j,
                    })),
                  },
                ]}
                bisaSinkron={bisaSinkron}
                resetHref={resetHref}
              />
            }
            columns={getHkiColumns((page - 1) * pageSize + 1, session)}
            data={data.rows}
            getRowKey={(r) => r.id}
            emptyState={
              hasFilter
                ? {
                    icon: <Search className="size-6" aria-hidden />,
                    title: "HKI tidak ditemukan",
                    description:
                      "Tidak ada data HKI yang cocok dengan kata kunci atau filter yang dipilih.",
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
                    icon: <ClipboardCheck className="size-6" aria-hidden />,
                    title: "Belum ada data HKI tercatat",
                    description:
                      perms.canCreate && milikSendiri
                        ? "Tarik data otomatis dari SINTA atau tambahkan HKI manual pertama Anda."
                        : "Belum ada data HKI yang tercatat untuk dosen ini.",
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
                          Tambah HKI Pertama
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
              itemLabel: "HKI",
              extraLeft: (
                <label className="flex items-center gap-2">
                  Baris per halaman:
                  <PageSizeSelect value={pageSize} />
                </label>
              ),
              buildHref: (p) => buildTridharmaHref(BASE_PATH, sp, FILTER_KEYS, p),
            }}
          />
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

export default function HkiPage({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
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
