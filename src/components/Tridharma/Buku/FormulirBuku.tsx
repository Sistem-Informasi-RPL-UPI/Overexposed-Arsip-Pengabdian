"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  Loader2,
  Send,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { PENULIS_MAKS, TAHUN_MIN } from "@/lib/kegiatan-form";
import {
  BUKU_ISBN_MAKS,
  BUKU_JENIS_MAKS,
  BUKU_JENIS_SARAN,
  BUKU_JUDUL_MAKS,
  BUKU_PENERBIT_MAKS,
} from "@/lib/buku-config";
import { HKI_NAMA_MAKS, HKI_NIM_MAKS, type TimTampil } from "@/lib/hki-config";

type Nilai = {
  judul: string;
  tahun: string;
  penerbit: string;
  isbn: string;
  jenis: string;
};

type AnggotaForm =
  | {
      key: string;
      tipe: "dosen";
      dosenId: number;
      nama: string;
      sintaId: string | null;
    }
  | { key: string; tipe: "mahasiswa"; nama: string; nim: string };

export interface DosenPilihan {
  id: number;
  nama: string;
  sintaId: string | null;
}

export interface DataAwalBuku {
  id: number;
  judul: string;
  tahun: number | null;
  penerbit: string;
  isbn: string;
  jenis: string;
  ketua: TimTampil | null;
  anggota: TimTampil[];
}

export interface FormulirBukuProps {
  ketua?: { nama: string; sintaId: string | null };
  daftarDosen?: DosenPilihan[];
  draftKey?: string;
  kembaliHref?: string;
  awal?: DataAwalBuku;
}

function RequiredLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <Label
      htmlFor={htmlFor}
      className="gap-1 text-sm font-semibold leading-5 text-[#131b2e]"
    >
      {children}
      <span className="font-bold text-[#ba1a1a]">*</span>
    </Label>
  );
}

const inputClass =
  "h-11 rounded-lg border border-[#eaedff] bg-white px-3.5 py-3 text-sm text-[#131b2e] shadow-none placeholder:text-[#757684] focus-visible:border-[#1e40af] focus-visible:ring-1 focus-visible:ring-[#1e40af] disabled:cursor-not-allowed disabled:opacity-60";
const selectClass = cn(
  inputClass,
  "w-full appearance-none pr-10 outline-none focus-visible:outline-none",
);

const noSpinner =
  "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

const cardClass = "rounded-xl bg-white p-8 shadow-[0_1px_2px_rgba(0,0,0,0.05)]";
const headingFont = "font-[family-name:var(--font-lexend)]";
const barisTimClass =
  "flex items-center justify-between gap-3 rounded-lg bg-[#ececf3] px-4 py-3";
const badgeClass =
  "shrink-0 rounded-md bg-[#8dccf1]/60 px-2.5 py-0.5 text-xs font-bold text-[#00288e]";

function jamWib(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(".", ":");
}

function subjudulDosen(sintaId: string | null, label: string) {
  return sintaId ? `${label} • SINTA ID: ${sintaId}` : label;
}

export function FormulirBuku({
  ketua,
  daftarDosen = [],
  draftKey,
  kembaliHref,
  awal: dataAwal,
}: FormulirBukuProps) {
  const router = useRouter();
  const modeEdit = dataAwal !== undefined;
  const kembali = kembaliHref ?? "/tridharma/buku";
  const kunciDraf = modeEdit ? undefined : draftKey;

  const awal = React.useMemo<Nilai>(
    () =>
      dataAwal
        ? {
            judul: dataAwal.judul,
            tahun: dataAwal.tahun !== null ? String(dataAwal.tahun) : "",
            penerbit: dataAwal.penerbit,
            isbn: dataAwal.isbn,
            jenis: dataAwal.jenis,
          }
        : { judul: "", tahun: "", penerbit: "", isbn: "", jenis: "" },
    [dataAwal],
  );

  const [nilai, setNilai] = React.useState<Nilai>(awal);
  const [anggota, setAnggota] = React.useState<AnggotaForm[]>([]);
  const [siap, setSiap] = React.useState(false);
  const [pesanDraf, setPesanDraf] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sukses, setSukses] = React.useState<string | null>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const suksesRef = React.useRef<HTMLDivElement>(null);

  const [panelTerbuka, setPanelTerbuka] = React.useState(false);
  const [tipeBaru, setTipeBaru] = React.useState<"dosen" | "mahasiswa">(
    "dosen",
  );
  const [dosenBaru, setDosenBaru] = React.useState("");
  const [namaMhs, setNamaMhs] = React.useState("");
  const [nimMhs, setNimMhs] = React.useState("");
  const [galatPanel, setGalatPanel] = React.useState<string | null>(null);

  const ubah = (kunci: keyof Nilai, v: string) =>
    setNilai((s) => ({ ...s, [kunci]: v }));

  const dosenById = React.useMemo(
    () => new Map(daftarDosen.map((d) => [d.id, d])),
    [daftarDosen],
  );
  const dosenTersedia = daftarDosen.filter(
    (d) => !anggota.some((a) => a.tipe === "dosen" && a.dosenId === d.id),
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!kunciDraf) {
        setSiap(true);
        return;
      }
      try {
        const mentah = localStorage.getItem(kunciDraf);
        if (mentah) {
          const draf = JSON.parse(mentah) as {
            nilai?: Partial<Record<keyof Nilai, unknown>>;
            anggota?: unknown;
          };
          const pulih: Partial<Nilai> = {};
          for (const k of [
            "judul",
            "tahun",
            "penerbit",
            "isbn",
            "jenis",
          ] as const) {
            if (typeof draf.nilai?.[k] === "string")
              pulih[k] = draf.nilai[k] as string;
          }

          const anggotaPulih: AnggotaForm[] = [];
          if (Array.isArray(draf.anggota)) {
            for (const a of draf.anggota as Record<string, unknown>[]) {
              if (a?.tipe === "dosen" && typeof a.dosenId === "number") {
                const d = dosenById.get(a.dosenId);
                if (d)
                  anggotaPulih.push({
                    key: `d-${d.id}`,
                    tipe: "dosen",
                    dosenId: d.id,
                    nama: d.nama,
                    sintaId: d.sintaId,
                  });
              } else if (
                a?.tipe === "mahasiswa" &&
                typeof a.nama === "string" &&
                a.nama.trim()
              ) {
                const nim = typeof a.nim === "string" ? a.nim : "";
                anggotaPulih.push({
                  key: `m-${a.nama.toLowerCase()}-${nim}`,
                  tipe: "mahasiswa",
                  nama: a.nama,
                  nim,
                });
              }
            }
          }

          if (Object.keys(pulih).length > 0 || anggotaPulih.length > 0) {
            setNilai((s) => ({ ...s, ...pulih }));
            setAnggota(anggotaPulih.slice(0, PENULIS_MAKS - 1));
            setPesanDraf("Draf sebelumnya dipulihkan dari perangkat ini.");
          }
        }
      } catch {
        // abaikan
      }
      setSiap(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [kunciDraf, dosenById]);

  React.useEffect(() => {
    if (!siap || !kunciDraf) return;
    const timer = window.setTimeout(() => {
      try {
        const tidakBerubah =
          nilai.judul === "" &&
          nilai.tahun === "" &&
          nilai.penerbit === "" &&
          nilai.isbn === "" &&
          nilai.jenis === "" &&
          anggota.length === 0;
        if (tidakBerubah) {
          localStorage.removeItem(kunciDraf);
          return;
        }
        localStorage.setItem(
          kunciDraf,
          JSON.stringify({
            nilai,
            anggota: anggota.map((a) =>
              a.tipe === "dosen"
                ? { tipe: a.tipe, dosenId: a.dosenId }
                : { tipe: a.tipe, nama: a.nama, nim: a.nim },
            ),
          }),
        );
        setPesanDraf(
          `Draf disimpan di perangkat ini pukul ${jamWib(new Date())} WIB.`,
        );
      } catch {
        // abaikan
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [nilai, anggota, siap, kunciDraf]);

  React.useEffect(() => {
    if (error)
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  React.useEffect(() => {
    if (sukses)
      suksesRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }, [sukses]);

  const tambahAnggota = () => {
    setGalatPanel(null);
    if (anggota.length >= PENULIS_MAKS - 1) {
      setGalatPanel(`Tim maksimal ${PENULIS_MAKS} orang (termasuk ketua).`);
      return;
    }

    if (tipeBaru === "dosen") {
      const d = dosenById.get(Number(dosenBaru));
      if (!d) {
        setGalatPanel("Pilih dosen terlebih dahulu.");
        return;
      }
      setAnggota((s) => [
        ...s,
        {
          key: `d-${d.id}`,
          tipe: "dosen",
          dosenId: d.id,
          nama: d.nama,
          sintaId: d.sintaId,
        },
      ]);
      setDosenBaru("");
    } else {
      const nama = namaMhs.replace(/\s+/g, " ").trim();
      const nim = nimMhs.trim();
      if (!nama) {
        setGalatPanel("Nama mahasiswa wajib diisi.");
        return;
      }
      if (nim && !/^[A-Za-z0-9./-]{1,20}$/.test(nim)) {
        setGalatPanel(
          `NIM hanya boleh huruf/angka dan maksimal ${HKI_NIM_MAKS} karakter.`,
        );
        return;
      }
      const key = `m-${nama.toLowerCase()}-${nim}`;
      if (anggota.some((a) => a.key === key)) {
        setGalatPanel("Mahasiswa ini sudah ada di daftar.");
        return;
      }
      setAnggota((s) => [...s, { key, tipe: "mahasiswa", nama, nim }]);
      setNamaMhs("");
      setNimMhs("");
    }
    setPanelTerbuka(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    setSukses(null);
    setSubmitting(true);
    try {
      const daftarPenulis = !dataAwal
        ? [ketua?.nama, ...anggota.map((a) => a.nama)]
            .map((n) => n?.trim())
            .filter((n): n is string => Boolean(n))
        : [];

      const payload = {
        judul: nilai.judul.trim(),
        tahun: Number(nilai.tahun),
        kategori: nilai.jenis.trim() || null,
        penerbit: nilai.penerbit.trim() || null,
        isbn: nilai.isbn.trim() || null,
        ...(!dataAwal && daftarPenulis.length > 0
          ? { penulis: daftarPenulis.join("; ") }
          : {}),
      };

      const res = await fetch(
        dataAwal ? `/api/tridarma/buku/${dataAwal.id}` : "/api/tridarma/buku",
        {
          method: dataAwal ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!res.ok) {
        setError(body?.message ?? "Gagal menyimpan data buku.");
        return;
      }

      if (dataAwal) {
        setSukses(body?.message ?? "Perubahan buku berhasil disimpan.");
        router.refresh();
        return;
      }

      if (kunciDraf) {
        try {
          localStorage.removeItem(kunciDraf);
        } catch {
          // abaikan
        }
      }
      router.push(kembali);
      router.refresh();
    } catch {
      setError(
        "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const opsiJenis =
    nilai.jenis && !BUKU_JENIS_SARAN.includes(nilai.jenis)
      ? [...BUKU_JENIS_SARAN, nilai.jenis]
      : BUKU_JENIS_SARAN;

  const ketuaTampil = modeEdit
    ? dataAwal.ketua
      ? {
          nama: dataAwal.ketua.nama,
          subjudul:
            dataAwal.ketua.tipe === "dosen"
              ? subjudulDosen(dataAwal.ketua.sintaId, "Dosen Penulis")
              : dataAwal.ketua.tipe === "mahasiswa"
                ? "Penulis"
                : "Daftar penulis tercatat",
        }
      : null
    : ketua
      ? {
          nama: ketua.nama,
          subjudul: subjudulDosen(ketua.sintaId, "Dosen Penulis"),
        }
      : null;

  const sumberAnggota: Array<AnggotaForm | TimTampil> = modeEdit
    ? dataAwal.anggota
    : anggota;
  const anggotaTampil = sumberAnggota.map((a, i) => {
    const tipe = a.tipe;
    const nomorDosen = sumberAnggota
      .slice(0, i + 1)
      .filter((item) => item.tipe === "dosen").length;
    const sintaId = "sintaId" in a ? a.sintaId : null;
    const nim = "nim" in a ? a.nim : null;
    const subjudul =
      tipe === "dosen"
        ? subjudulDosen(sintaId ?? null, `Dosen Anggota ${nomorDosen}`)
        : tipe === "mahasiswa"
          ? `Mahasiswa Pelaksana${nim ? ` • NIM: ${nim}` : ""}`
          : "Anggota";
    return {
      key: "key" in a ? a.key : `${a.nama}-${i}`,
      indeks: i,
      tipe,
      nama: a.nama,
      subjudul,
    };
  });

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={submitting}
      className="flex min-h-full w-full flex-col bg-[#faf8ff]"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 p-8">
        {pesanDraf && !sukses && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-xl bg-[#d6f6e8] px-4 py-3 text-sm font-medium text-[#131b2e]"
          >
            <CheckCircle2
              className="size-[18px] shrink-0 text-[#176f41]"
              aria-hidden
            />
            {pesanDraf}
          </div>
        )}

        {sukses && (
          <div
            ref={suksesRef}
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="size-4" aria-hidden />
              {sukses}
            </span>
            <Link
              href={kembali}
              className="font-semibold underline underline-offset-2"
            >
              Lihat daftar buku
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-white px-8 py-7 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <h1
            className={cn(
              headingFont,
              "text-[28px] font-bold leading-9 tracking-[-0.7px] text-[#131b2e]",
            )}
          >
            {modeEdit ? "Edit Data Buku" : "Formulir Data Buku"}
          </h1>
          {!modeEdit && (
            <span className="inline-flex items-center gap-2 rounded-full bg-[#eaedff] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.44px] text-[#444653]">
              <span className="size-2 rounded-full bg-[#757684]" aria-hidden />
              Status: Draft (tersimpan otomatis)
            </span>
          )}
        </div>

        {error && (
          <div ref={errorRef}>
            <Alert
              variant="destructive"
              className="relative border-[#ba1a1a]/30 bg-[#ba1a1a]/5 pr-12 text-[#ba1a1a]"
            >
              <AlertCircle className="size-4" />
              <AlertTitle className="font-semibold">Gagal menyimpan</AlertTitle>
              <AlertDescription className="text-[#ba1a1a]/90">
                {error}
              </AlertDescription>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setError(null)}
                className="absolute right-3 top-3 rounded-md p-1 text-[#ba1a1a] hover:bg-[#ba1a1a]/10"
              >
                <X className="size-4" />
              </button>
            </Alert>
          </div>
        )}

        <section className={cardClass}>
          <h2
            className={cn(
              headingFont,
              "mb-6 text-xl font-bold leading-7 text-[#131b2e]",
            )}
          >
            Informasi Utama
          </h2>

          <fieldset
            disabled={submitting}
            className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0"
          >
            <div className="flex flex-col gap-1.5">
              <RequiredLabel htmlFor="judul">Judul Buku</RequiredLabel>
              <Input
                id="judul"
                name="judul"
                required
                maxLength={BUKU_JUDUL_MAKS}
                value={nilai.judul}
                onChange={(e) => ubah("judul", e.target.value)}
                aria-describedby="judul-bantuan"
                placeholder="Masukkan judul buku"
                className={inputClass}
              />
              <p
                id="judul-bantuan"
                className="flex items-center gap-1.5 pt-0.5 text-[13px] leading-[18px] text-[#444653]"
              >
                <CheckCircle2
                  className="size-[13px] shrink-0 text-[#176f41]"
                  aria-hidden
                />
                Judul sesuai dengan format RKAT Prodi Rekayasa Perangkat Lunak.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <RequiredLabel htmlFor="tahun">Tahun Terbit</RequiredLabel>
                <Input
                  id="tahun"
                  name="tahun"
                  type="number"
                  inputMode="numeric"
                  required
                  min={TAHUN_MIN}
                  max={new Date().getFullYear() + 1}
                  value={nilai.tahun}
                  onChange={(e) => ubah("tahun", e.target.value.slice(0, 4))}
                  placeholder={String(new Date().getFullYear())}
                  className={cn(inputClass, noSpinner)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <RequiredLabel htmlFor="penerbit">Penerbit</RequiredLabel>
                <Input
                  id="penerbit"
                  name="penerbit"
                  required
                  maxLength={BUKU_PENERBIT_MAKS}
                  value={nilai.penerbit}
                  onChange={(e) => ubah("penerbit", e.target.value)}
                  placeholder="Contoh: UPI Press"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <RequiredLabel htmlFor="isbn">Nomor ISBN</RequiredLabel>
                <Input
                  id="isbn"
                  name="isbn"
                  inputMode="numeric"
                  required
                  maxLength={BUKU_ISBN_MAKS}
                  value={nilai.isbn}
                  onChange={(e) => ubah("isbn", e.target.value)}
                  placeholder="Contoh: 9786231796523"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <RequiredLabel htmlFor="jenis">Jenis Buku</RequiredLabel>
                <div className="relative">
                  <select
                    id="jenis"
                    name="jenis"
                    required
                    value={nilai.jenis}
                    onChange={(e) =>
                      ubah("jenis", e.target.value.slice(0, BUKU_JENIS_MAKS))
                    }
                    className={selectClass}
                  >
                    <option value="" disabled>
                      Pilih jenis buku
                    </option>
                    {opsiJenis.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[#444653]"
                    aria-hidden
                  />
                </div>
              </div>
            </div>
          </fieldset>
        </section>

        <section className={cardClass}>
          <h2
            className={cn(
              headingFont,
              "mb-6 text-xl font-bold leading-7 text-[#131b2e]",
            )}
          >
            Tim Penulis
          </h2>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold leading-5 text-[#131b2e]">
                Ketua
              </p>
              {ketuaTampil ? (
                <div className={barisTimClass}>
                  <div className="min-w-0">
                    <p className="break-words text-sm font-bold text-[#131b2e]">
                      {ketuaTampil.nama}
                    </p>
                    <p className="text-sm text-[#444653]">
                      {ketuaTampil.subjudul}
                    </p>
                  </div>
                  <span className={badgeClass}>Penulis 1</span>
                </div>
              ) : (
                <p className="text-sm text-[#444653]">Ketua belum tercatat.</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold leading-5 text-[#131b2e]">
                Anggota Tim{" "}
                <span className="text-xs font-normal text-[#444653]">
                  (Dosen/Mahasiswa)
                </span>
              </p>

              {anggotaTampil.length === 0 ? (
                <p className="text-sm text-[#444653]">
                  {modeEdit
                    ? "Tidak ada anggota lain."
                    : "Belum ada anggota tambahan."}
                </p>
              ) : (
                <ol
                  aria-label="Anggota tim"
                  className="m-0 flex list-none flex-col gap-2 p-0"
                >
                  {anggotaTampil.map((a) => (
                    <li key={a.key} className={barisTimClass}>
                      <div className="flex min-w-0 items-center gap-3">
                        {a.tipe === "mahasiswa" ? (
                          <GraduationCap
                            className="size-5 shrink-0 text-[#00288e]"
                            aria-hidden
                          />
                        ) : (
                          <User
                            className="size-5 shrink-0 text-[#00288e]"
                            aria-hidden
                          />
                        )}
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-[#131b2e]">
                            {a.nama}
                          </p>
                          <p className="text-sm text-[#444653]">{a.subjudul}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={badgeClass}>
                          Penulis {a.indeks + 2}
                        </span>
                        {!modeEdit && (
                          <button
                            type="button"
                            disabled={submitting}
                            aria-label={`Hapus anggota: ${a.nama}`}
                            title="Hapus anggota"
                            onClick={() =>
                              setAnggota((s) =>
                                s.filter((x) => x.key !== a.key),
                              )
                            }
                            className="rounded-md p-1 text-[#ba1a1a] hover:bg-[#ba1a1a]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ba1a1a]/40"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              {!modeEdit && (
                <div className="mt-1 flex flex-col gap-3">
                  {!panelTerbuka && (
                    <div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setGalatPanel(null);
                          setPanelTerbuka(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#e2e7ff] px-3.5 py-2 text-xs font-semibold text-[#00288e] hover:bg-[#d3dafc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af]"
                      >
                        <UserPlus className="size-4" aria-hidden />
                        Tambah Anggota Tim
                      </button>
                    </div>
                  )}

                  {panelTerbuka && (
                    <div
                      role="group"
                      aria-label="Tambah anggota tim"
                      className="flex flex-col gap-4 rounded-lg border border-[#eaedff] bg-[#faf8ff] p-4"
                    >
                      <div
                        className="inline-flex w-fit gap-1 rounded-lg bg-[#eaedff] p-1"
                        role="tablist"
                        aria-label="Jenis anggota"
                      >
                        {(["dosen", "mahasiswa"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            role="tab"
                            aria-selected={tipeBaru === t}
                            onClick={() => {
                              setTipeBaru(t);
                              setGalatPanel(null);
                            }}
                            className={cn(
                              "rounded-md px-3 py-1.5 text-xs font-semibold",
                              tipeBaru === t
                                ? "bg-white text-[#00288e] shadow-sm"
                                : "text-[#444653] hover:bg-white/60",
                            )}
                          >
                            {t === "dosen" ? "Dosen" : "Mahasiswa"}
                          </button>
                        ))}
                      </div>

                      {tipeBaru === "dosen" ? (
                        <div className="flex flex-col gap-1.5">
                          <Label
                            htmlFor="anggota-dosen"
                            className="text-sm font-semibold text-[#131b2e]"
                          >
                            Pilih dosen
                          </Label>
                          <div className="relative">
                            <select
                              id="anggota-dosen"
                              value={dosenBaru}
                              onChange={(e) => setDosenBaru(e.target.value)}
                              disabled={dosenTersedia.length === 0}
                              className={selectClass}
                            >
                              <option value="">
                                {dosenTersedia.length === 0
                                  ? "Tidak ada dosen lain"
                                  : "Pilih dosen..."}
                              </option>
                              {dosenTersedia.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.nama}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[#444653]"
                              aria-hidden
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                          <div className="flex flex-col gap-1.5">
                            <Label
                              htmlFor="anggota-nama"
                              className="text-sm font-semibold text-[#131b2e]"
                            >
                              Nama mahasiswa
                            </Label>
                            <Input
                              id="anggota-nama"
                              maxLength={HKI_NAMA_MAKS}
                              value={namaMhs}
                              onChange={(e) => setNamaMhs(e.target.value)}
                              placeholder="Nama lengkap mahasiswa"
                              className={inputClass}
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <Label
                              htmlFor="anggota-nim"
                              className="text-sm font-semibold text-[#131b2e]"
                            >
                              NIM{" "}
                              <span className="text-xs font-normal text-[#757684]">
                                (opsional)
                              </span>
                            </Label>
                            <Input
                              id="anggota-nim"
                              maxLength={HKI_NIM_MAKS}
                              value={nimMhs}
                              onChange={(e) => setNimMhs(e.target.value)}
                              placeholder="Contoh: 2103452"
                              className={inputClass}
                            />
                          </div>
                        </div>
                      )}

                      {galatPanel && (
                        <p
                          role="alert"
                          className="text-[13px] font-medium text-[#ba1a1a]"
                        >
                          {galatPanel}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={tambahAnggota}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#1e40af] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e40af]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af]"
                        >
                          <UserPlus className="size-4" aria-hidden />
                          Tambahkan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPanelTerbuka(false);
                            setGalatPanel(null);
                          }}
                          className="rounded-lg px-3.5 py-2 text-xs font-semibold text-[#444653] hover:bg-[#eaedff]"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 flex h-20 items-center justify-between gap-4 bg-white/95 px-8 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-[6px]">
        <Link
          href={kembali}
          aria-disabled={submitting}
          className="inline-flex items-center gap-3 rounded-md px-4 py-2.5 text-sm font-semibold text-[#444653] hover:bg-[#f2f3ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e40af]"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Batal / Kembali ke Direktori
        </Link>

        <Button
          type="submit"
          disabled={submitting}
          className="h-10 min-w-[160px] gap-1.5 rounded-md bg-[#1e40af] px-4 text-sm font-semibold text-white shadow-md hover:bg-[#1e40af]/90 disabled:opacity-80"
        >
          {submitting ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Menyimpan...
            </>
          ) : (
            <>
              {modeEdit ? "Simpan Perubahan" : "Simpan Buku"}
              <Send className="size-3.5" aria-hidden />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export default FormulirBuku;
