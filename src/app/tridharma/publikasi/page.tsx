import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, Plus, RotateCcw, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { getTridharmaPermissions } from "@/lib/rbac";
import { resolveTridharmaScope } from "@/lib/tridharma-scope";
import { getPublikasiList, PAGE_SIZE } from "@/lib/publikasi";
import { getDaftarDosen } from "@/lib/tridharma-dashboard";
import DataTable, { type DataTableColumn } from "@/components/Arsip/DataTable";
import PublikasiChart from "@/components/Tridharma/Publikasi/PublikasiChart";
import HapusPublikasiButton from "@/components/Tridharma/Publikasi/HapusPublikasiButton";
import DaftarDosen from "@/components/Tridharma/DaftarDosen";
import {
  buildTridharmaHref,
  firstParam,
  hasActiveTridharmaFilter,
  toPositiveInt,
  tridharmaCardClass,
  TridharmaFilterBar,
  TridharmaPageHeader,
  TridharmaRowActions,
  TridharmaUnlinkedSection,
  type TridharmaSearchParams,
} from "@/components/Tridharma/TridharmaPageComponents";
import { buttonVariants } from "@/components/ui/button";

const BASE_PATH = "/tridharma/publikasi";
const FORM_PATH = "/tridharma/publikasi/formulir";
const FILTER_KEYS = ["q", "tahun", "jenis", "akreditasi", "dosen"] as const;
const ACTIVE_FILTER_KEYS = ["q", "tahun", "jenis", "akreditasi"] as const;

type PublikasiRow = Awaited<ReturnType<typeof getPublikasiList>>["rows"][number];
type Session = Awaited<ReturnType<typeof getSession>>;

function getPublikasiColumns(
  startNo: number,
  session: Session,
  showActions: boolean,
): DataTableColumn<PublikasiRow>[] {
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
      header: "Judul Publikasi",
      cellClassName:
        "whitespace-normal py-4 pr-6 text-sm font-semibold leading-5 text-[var(--color-text-ink)]",
      render: (r) => (
        <>
          {r.judul}
          <span className="block text-xs font-normal leading-4 tracking-[0.24px] text-[var(--color-text-secondary)]">
            Dosen: {r.dosen.join(", ") || "-"}
            {r.jenis ? ` · ${r.jenis}` : ""}
          </span>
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
      key: "jurnal",
      header: "Jurnal",
      cellClassName:
        "whitespace-normal text-xs leading-4 tracking-[0.24px] text-[var(--color-text-ink)]",
      render: (r) => r.jurnal ?? "-",
    },
    {
      key: "akreditasi",
      header: "Akreditasi",
      render: (r) => {
        const badges = [r.kuartil, r.akreditasi].filter(Boolean);
        return (
          <div className="flex flex-wrap gap-1">
            {badges.map((a) => (
              <span
                key={a}
                className="rounded-full bg-[var(--color-tint-sky)] px-2.5 py-1 text-[11px] font-bold leading-[14px] tracking-[0.44px] text-[var(--color-text-ink)]"
              >
                {a}
              </span>
            ))}
            {badges.length === 0 && (
              <span className="text-xs text-[var(--color-text-muted)]">-</span>
            )}
          </div>
        );
      },
    },
    {
      key: "aksi",
      header: "Aksi",
      align: "right",
      headerClassName: "w-[140px]",
      render: (r) => {
        const rowPerms = getTridharmaPermissions(session, r.dosenIds);
        return (
          <TridharmaRowActions
            externalUrl={r.url}
            externalLabel={`Buka publikasi: ${r.judul}`}
            canUpdate={showActions && rowPerms.canUpdate}
            editHref={`${FORM_PATH}?id=${r.id}`}
            editLabel={`Edit publikasi: ${r.judul}`}
            deleteSlot={
              showActions && rowPerms.canDelete ? (
                <HapusPublikasiButton id={r.id} judul={r.judul} />
              ) : null
            }
          />
        );
      },
    },
  ];
}

async function PublikasiContent({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
  const sp = await searchParams;
  const session = await getSession();
  const perms = getTridharmaPermissions(session);

  const {
    personal,
    dosenParam,
    dosenId,
    belumTerhubung,
    milikSendiri,
    perluPilih,
  } = resolveTridharmaScope(session, firstParam(sp.dosen));
  const bisaSinkron = personal && milikSendiri;

  const page = toPositiveInt(firstParam(sp.page)) ?? 1;
  const dataPromise = belumTerhubung
    ? Promise.resolve(null)
    : perluPilih
      ? getPublikasiList({ page: 1 })
      : getPublikasiList({
          q: firstParam(sp.q)?.trim().slice(0, 100) || undefined,
          tahun: toPositiveInt(firstParam(sp.tahun)),
          jenis: firstParam(sp.jenis)?.trim() || undefined,
          akreditasi: firstParam(sp.akreditasi)?.trim() || undefined,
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
        title="Data Publikasi"
        subtitle={
          perluPilih
            ? "Publikasi seluruh dosen · pilih dosen di bawah untuk melihat per dosen"
            : milikSendiri
              ? "Publikasi milik kamu"
              : data?.dosen?.nama
                ? `Publikasi ${data.dosen.nama}`
                : "Publikasi dosen"
        }
        basePath={BASE_PATH}
        showBackToOwnLink={
          personal && dosenParam !== undefined && !milikSendiri
        }
        backToOwnLabel="Kembali ke publikasi saya"
        totalBadge={
          data
            ? {
                icon: <BookOpen className="size-5" aria-hidden />,
                label: "Total Publikasi",
                valueText: `${data.totalScope} Artikel`,
              }
            : undefined
        }
        createAction={
          perms.canCreate
            ? { href: FORM_PATH, label: "Tambah Publikasi" }
            : undefined
        }
      />

      {perluPilih ? (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah publikasi per tahun (seluruh dosen)
            </h2>
            <PublikasiChart data={data?.grafik ?? []} />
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
            title="Publikasi Terbaru"
            headerActions={
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                5 terbaru dari {data?.totalScope ?? 0} publikasi
              </p>
            }
            columns={getPublikasiColumns(1, session, false)}
            data={(data?.rows ?? []).slice(0, 5)}
            getRowKey={(r) => r.id}
            emptyState={{
              icon: <BookOpen className="size-6" aria-hidden />,
              title: "Belum ada data publikasi tercatat",
              description:
                "Publikasi ilmiah dari seluruh dosen Program Studi RPL akan tampil di sini setelah disinkronkan atau ditambahkan.",
            }}
          />
        </>
      ) : belumTerhubung || !data ? (
        <TridharmaUnlinkedSection
          entityLabel="publikasi"
          daftarDosen={daftarDosen}
          basePath={BASE_PATH}
        />
      ) : (
        <>
          <section className={cn(tridharmaCardClass, "p-4")}>
            <h2 className="mb-2 text-center text-sm font-semibold text-[var(--color-text-secondary)]">
              Jumlah publikasi per tahun
            </h2>
            <PublikasiChart data={data.grafik} />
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
                searchPlaceholder="Cari judul publikasi..."
                searchAriaLabel="Cari publikasi"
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
                    name: "jenis",
                    label: "Jenis:",
                    allLabel: "Semua Jenis",
                    defaultValue: firstParam(sp.jenis) ?? "",
                    options: data.opsi.jenis.map((j) => ({
                      value: j,
                      label: j,
                    })),
                  },
                  {
                    name: "akreditasi",
                    label: "Akreditasi:",
                    allLabel: "Semua Akreditasi",
                    defaultValue: firstParam(sp.akreditasi) ?? "",
                    options: data.opsi.akreditasi.map((a) => ({
                      value: a,
                      label: a,
                    })),
                  },
                ]}
                bisaSinkron={bisaSinkron}
                resetHref={resetHref}
                summary={{
                  from,
                  to,
                  total: data.total,
                  entityLabel: "publikasi",
                  showSyncInfo: Boolean(data.dosen),
                  lastSyncedAt: data.dosen?.last_synced_at,
                }}
              />
            }
            columns={getPublikasiColumns(
              (page - 1) * PAGE_SIZE + 1,
              session,
              true,
            )}
            data={data.rows}
            getRowKey={(r) => r.id}
            emptyState={
              hasFilter
                ? {
                    icon: <Search className="size-6" aria-hidden />,
                    title: "Publikasi tidak ditemukan",
                    description:
                      "Tidak ada artikel publikasi yang cocok dengan kata kunci atau filter yang dipilih.",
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
                    title: "Belum ada publikasi ilmiah tercatat",
                    description:
                      perms.canCreate && milikSendiri
                        ? "Tarik data otomatis dari SINTA atau tambahkan artikel publikasi manual pertama Anda."
                        : "Belum ada data publikasi ilmiah yang tercatat untuk dosen ini.",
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
                          Tambah Publikasi Pertama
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
              itemLabel: "publikasi",
              buildHref: (p) => buildTridharmaHref(BASE_PATH, sp, FILTER_KEYS, p),
            }}
          />
        </>
      )}
    </>
  );
}

function PublikasiSkeleton() {
  return (
    <>
      <div className="h-[100px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[420px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
      <div className="h-[400px] animate-pulse rounded-xl bg-[var(--color-bg-surface)]" />
    </>
  );
}

export default function PublikasiPage({
  searchParams,
}: {
  searchParams: Promise<TridharmaSearchParams>;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex flex-col gap-6 px-6 pt-4">
        <Suspense fallback={<PublikasiSkeleton />}>
          <PublikasiContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
