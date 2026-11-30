import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { HandHeart, Plus, RotateCcw, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { resolveTridharmaScope } from "@/lib/tridharma-scope";
import { getKegiatanList, PAGE_SIZE, rupiah } from "@/lib/penelitian";
import { getDaftarDosen } from "@/lib/tridharma-dashboard";
import DataTable, { type DataTableColumn } from "@/components/Arsip/DataTable";
import KegiatanChart from "@/components/Tridharma/Penelitian/PenelitianCharts";
import DaftarDosen from "@/components/Tridharma/DaftarDosen";
import HapusPengabdianButton from "@/components/Tridharma/Pengabdian/HapusPengabdianButton";
import EksporKegiatan from "@/components/Tridharma/Pengabdian/EksporKegiatan";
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
  title: "Data Pengabdian | Sistem Informasi RPL",
};

const BASE_PATH = "/tridharma/pengabdian";
const FORM_PATH = "/tridharma/pengabdian/tambah";
const EDIT_PATH = "/tridharma/pengabdian/edit";
const FILTER_KEYS = ["q", "tahun", "dosen"] as const;
const ACTIVE_FILTER_KEYS = ["q", "tahun"] as const;

type PengabdianRow = Awaited<ReturnType<typeof getKegiatanList>>["rows"][number];
type Session = Awaited<ReturnType<typeof getSession>>;

function getPengabdianColumns(
  startNo: number,
  session: Session,
): DataTableColumn<PengabdianRow>[] {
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
      header: "Judul Pengabdian",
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
            editHref={`${EDIT_PATH}?id=${r.id}`}
            editLabel={`Edit pengabdian: ${r.judul}`}
            deleteSlot={
              rowPerms.canDelete ? (
                <HapusPengabdianButton id={r.id} judul={r.judul} />
              ) : null
            }
          />
        );
      },
    },
  ];
}

async function PengabdianContent({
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
      ? getKegiatanList({ jenis: "pengabdian", page: 1, hanyaAdaDosen: true })
      : getKegiatanList({
          jenis: "pengabdian",
          q: firstParam(sp.q)?.trim().slice(0, 100) || undefined,
          tahun: toPositiveInt(firstParam(sp.tahun)),
          dosenId,
          hanyaAdaDosen: true,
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
        title="Data Pengabdian"
        subtitle={
          perluPilih
            ? "Pilih dosen untuk melihat pengabdiannya"
            : milikSendiri
              ? "Pengabdian milik kamu"
              : data?.dosen?.nama
                ? `Pengabdian ${data.dosen.nama}`
                : "Pengabdian dosen"
        }
        basePath={BASE_PATH}
        showBackToOwnLink={
          personal && dosenParam !== undefined && !milikSendiri
        }
        backToOwnLabel="Kembali ke pengabdian saya"
        totalBadge={
          data
            ? {
                icon: <HandHeart className="size-5" aria-hidden />,
                label: "Total Pengabdian",
                valueText: `${data.totalScope} Kegiatan`,
              }
            : undefined
        }
        createAction={
          perms.canCreate
            ? { href: FORM_PATH, label: "Tambah Pengabdian" }
            : undefined
        }
      />

      {perluPilih ? (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah pengabdian per tahun (seluruh dosen)
            </h2>
            <KegiatanChart data={data?.grafik ?? []} label="pengabdian" />
          </section>

          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[760px]"
            icon={
              <HandHeart
                className="size-4 text-[var(--color-primary-strong)]"
                aria-hidden
              />
            }
            title="Pengabdian Terbaru"
            headerActions={
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                {PAGE_SIZE} terbaru dari {data?.totalScope ?? 0} pengabdian
              </p>
            }
            columns={getPengabdianColumns(1, session)}
            data={data?.rows ?? []}
            getRowKey={(r) => r.id}
            emptyState={{
              icon: <HandHeart className="size-6" aria-hidden />,
              title: "Belum ada data pengabdian tercatat",
              description:
                "Kegiatan pengabdian kepada masyarakat dari seluruh dosen Program Studi RPL akan tampil di sini.",
            }}
          />
        </>
      ) : belumTerhubung || !data ? (
        <TridharmaUnlinkedSection
          entityLabel="pengabdian"
          daftarDosen={daftarDosen}
          basePath={BASE_PATH}
        />
      ) : (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah pengabdian per tahun
            </h2>
            <KegiatanChart data={data.grafik} label="pengabdian" />
          </section>

          <DaftarDosen
            dosen={daftarDosen}
            hrefBase={`${BASE_PATH}?dosen=`}
            desc={`${daftarDosen.length} dosen`}
          />

          <DataTable
            minWidthClassName="min-w-[760px]"
            topContent={
              <TridharmaFilterBar
                basePath={BASE_PATH}
                searchPlaceholder="Cari judul pengabdian..."
                searchAriaLabel="Cari pengabdian"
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
                ]}
                bisaSinkron={bisaSinkron}
                resetHref={resetHref}
                summary={{
                  from,
                  to,
                  total: data.total,
                  entityLabel: "pengabdian",
                  showSyncInfo: Boolean(data.dosen),
                  lastSyncedAt: data.dosen?.last_synced_at,
                  extraRight: (
                    <EksporKegiatan
                      jenis="pengabdian"
                      items={data.rows.map((k) => ({
                        judul: k.judul,
                        tahun: k.tahun,
                        dana: k.dana,
                        ketua: k.ketua,
                      }))}
                    />
                  ),
                }}
              />
            }
            columns={getPengabdianColumns(
              (page - 1) * PAGE_SIZE + 1,
              session,
            )}
            data={data.rows}
            getRowKey={(r) => r.id}
            emptyState={
              hasFilter
                ? {
                    icon: <Search className="size-6" aria-hidden />,
                    title: "Pengabdian tidak ditemukan",
                    description:
                      "Tidak ada data pengabdian yang cocok dengan kata kunci atau filter yang dipilih.",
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
                    icon: <HandHeart className="size-6" aria-hidden />,
                    title: "Belum ada kegiatan pengabdian tercatat",
                    description:
                      perms.canCreate && milikSendiri
                        ? "Tarik data otomatis dari SINTA atau tambahkan kegiatan pengabdian manual pertama Anda."
                        : "Belum ada data pengabdian yang tercatat untuk dosen ini.",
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
                          Tambah Pengabdian Pertama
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
              itemLabel: "pengabdian",
              buildHref: (p) => buildTridharmaHref(BASE_PATH, sp, FILTER_KEYS, p),
            }}
          />
        </>
      )}
    </>
  );
}

function PengabdianSkeleton() {
  return (
    <>
      <div className="h-[100px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[420px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[400px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
    </>
  );
}

export default function PengabdianPage({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex flex-col gap-6 px-6 pt-4">
        <Suspense fallback={<PengabdianSkeleton />}>
          <PengabdianContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
