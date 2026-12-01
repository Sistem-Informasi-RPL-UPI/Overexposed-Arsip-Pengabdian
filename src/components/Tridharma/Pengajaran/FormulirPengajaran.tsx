"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  JENIS_BERKAS_OPSI,
  SEMESTER_OPSI,
  tahunAjaranSekarang,
  type JenisBerkas,
  type Semester,
} from "@/lib/pengajaran-config";

/* ---------- Gaya bersama (mengikuti formulir Tridharma lain) ---------- */

const inputClass =
  "h-11 rounded-lg border border-[var(--color-tint-secondary)] bg-[var(--color-bg-surface)] px-3.5 py-3 text-sm text-[var(--color-text-ink)] shadow-none placeholder:text-[var(--color-text-muted)] focus-visible:border-[var(--color-primary-strong)] focus-visible:ring-1 focus-visible:ring-[var(--color-primary-strong)] disabled:cursor-not-allowed disabled:opacity-60";
const selectClass = cn(
  inputClass,
  "w-full appearance-none pr-10 outline-none focus-visible:outline-none",
);
const cardClass =
  "rounded-xl bg-[var(--color-bg-surface)] p-8 shadow-[0_1px_2px_rgba(0,0,0,0.05)]";
const headingFont = "font-[family-name:var(--font-lexend)]";

function Wajib({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="gap-1 text-sm font-semibold leading-5 text-[var(--color-text-ink)]">
      {children}
      <span className="font-bold text-[var(--color-danger-solid)]">*</span>
    </Label>
  );
}

function Opsional({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="text-sm font-semibold leading-5 text-[var(--color-text-ink)]">
      {children}
    </Label>
  );
}

function PilihanSelect({
  id,
  value,
  onChange,
  placeholder,
  children,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        name={id}
        required
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--color-text-secondary)]"
        aria-hidden
      />
    </div>
  );
}

/* ---------- Kerangka formulir + pengiriman ke API ---------- */

type KerangkaProps = {
  judul: string;
  judulKartu: string;
  endpoint: string; // contoh: /api/tridarma/pengajaran/kelas
  id?: number; // ada = mode edit (PATCH)
  kembaliHref: string;
  kembaliLabel: string;
  tombolSimpan: string;
  pesanSukses: string;
  /** Mengembalikan payload JSON, atau string berisi pesan kesalahan validasi. */
  bangunPayload: () => Record<string, unknown> | string;
  children: (submitting: boolean) => React.ReactNode;
};

function Kerangka({
  judul,
  judulKartu,
  endpoint,
  id,
  kembaliHref,
  kembaliLabel,
  tombolSimpan,
  pesanSukses,
  bangunPayload,
  children,
}: KerangkaProps) {
  const router = useRouter();
  const modeEdit = id !== undefined;
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const payload = bangunPayload();
    if (typeof payload === "string") {
      setError(payload);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(modeEdit ? `${endpoint}/${id}` : endpoint, {
        method: modeEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setError(body?.message ?? "Gagal menyimpan data.");
        return;
      }
      toast.success(body?.message ?? pesanSukses);
      router.push(kembaliHref);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={submitting}
      className="flex min-h-full w-full flex-col bg-[var(--color-bg-page,transparent)]"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 p-8">
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[var(--color-bg-surface)] px-8 py-7 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <h1
            className={cn(
              headingFont,
              "text-[28px] font-bold leading-9 tracking-[-0.7px] text-[var(--color-text-ink)]",
            )}
          >
            {judul}
          </h1>
        </div>

        {error && (
          <div ref={errorRef}>
            <Alert
              variant="destructive"
              className="relative border-[var(--color-danger-solid)]/30 bg-[var(--color-danger-bg)] pr-12 text-[var(--color-danger-solid)]"
            >
              <AlertCircle className="size-4" />
              <AlertTitle className="font-semibold">Gagal menyimpan</AlertTitle>
              <AlertDescription className="text-[var(--color-danger-solid)]/90">{error}</AlertDescription>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setError(null)}
                className="absolute right-3 top-3 rounded-md p-1 text-[var(--color-danger-solid)] hover:bg-[var(--color-danger-solid)]/10"
              >
                <X className="size-4" />
              </button>
            </Alert>
          </div>
        )}

        <section className={cardClass}>
          <h2 className={cn(headingFont, "mb-6 text-xl font-bold leading-7 text-[var(--color-text-ink)]")}>
            {judulKartu}
          </h2>
          <fieldset disabled={submitting} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
            {children(submitting)}
          </fieldset>
        </section>
      </div>

      <div className="sticky bottom-0 flex h-20 items-center justify-between gap-4 bg-[var(--color-bg-surface)]/95 px-8 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-[6px]">
        <Link
          href={kembaliHref}
          className="inline-flex items-center gap-3 rounded-md px-4 py-2.5 text-sm font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-tint-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-strong)]"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {kembaliLabel}
        </Link>

        <Button
          type="submit"
          disabled={submitting}
          className="h-10 min-w-[160px] gap-1.5 rounded-md bg-[var(--color-primary-strong)] px-4 text-sm font-semibold text-[var(--color-text-inverse)] shadow-md hover:bg-[var(--color-primary)] disabled:opacity-80"
        >
          {submitting ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Menyimpan...
            </>
          ) : (
            <>
              {tombolSimpan}
              <Send className="size-3.5" aria-hidden />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

/* ---------- Formulir Kelas ---------- */

export interface OpsiMatkul {
  id: number;
  kode: string;
  nama: string;
  sks: number;
}

export function FormulirKelas({
  matkul,
  awal,
  kembaliHref = "/tridharma/pengajaran",
}: {
  matkul: OpsiMatkul[];
  awal?: { id: number; matkul_id: number; tahun_ajaran: string; semester: Semester };
  kembaliHref?: string;
}) {
  const [matkulId, setMatkulId] = React.useState(awal ? String(awal.matkul_id) : "");
  const [tahun, setTahun] = React.useState(awal?.tahun_ajaran ?? tahunAjaranSekarang());
  const [semester, setSemester] = React.useState<string>(awal?.semester ?? "");
  const modeEdit = awal !== undefined;

  return (
    <Kerangka
      judul={modeEdit ? "Edit Kelas" : "Tambah Kelas"}
      judulKartu="Informasi Kelas"
      endpoint="/api/tridarma/pengajaran/kelas"
      id={awal?.id}
      kembaliHref={kembaliHref}
      kembaliLabel="Batal / Kembali ke Daftar Kelas"
      tombolSimpan={modeEdit ? "Simpan Perubahan" : "Simpan Kelas"}
      pesanSukses="Kelas berhasil disimpan."
      bangunPayload={() => {
        if (!matkulId) return "Pilih mata kuliah terlebih dahulu.";
        if (!/^\d{4}\/\d{4}$/.test(tahun.trim()))
          return "Tahun ajaran harus berformat YYYY/YYYY (contoh: 2025/2026).";
        if (!semester) return "Pilih semester Ganjil atau Genap.";
        return { matkul_id: Number(matkulId), tahun_ajaran: tahun.trim(), semester };
      }}
    >
      {() => (
        <>
          <div className="flex flex-col gap-1.5">
            <Wajib htmlFor="matkul_id">Mata Kuliah</Wajib>
            <PilihanSelect
              id="matkul_id"
              value={matkulId}
              onChange={setMatkulId}
              placeholder="Pilih mata kuliah"
            >
              {matkul.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.kode} - {m.nama} ({m.sks} SKS)
                </option>
              ))}
            </PilihanSelect>
            {matkul.length === 0 && (
              <p className="text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
                Belum ada mata kuliah. Minta Kaprodi atau Staff Kaprodi menambahkannya di menu Mata Kuliah.
              </p>
            )}
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Wajib htmlFor="tahun_ajaran">Tahun Ajaran</Wajib>
              <Input
                id="tahun_ajaran"
                name="tahun_ajaran"
                required
                maxLength={9}
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
                placeholder="2025/2026"
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Wajib htmlFor="semester">Semester</Wajib>
              <PilihanSelect id="semester" value={semester} onChange={setSemester} placeholder="Pilih semester">
                {SEMESTER_OPSI.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </PilihanSelect>
            </div>
          </div>
        </>
      )}
    </Kerangka>
  );
}

/* ---------- Formulir Berkas ---------- */

export function FormulirBerkas({
  kelasId,
  kelasLabel,
  awal,
}: {
  kelasId: number;
  /** Teks pengenal kelas, mis. "IF101 - Algoritma (2025/2026 Ganjil)". */
  kelasLabel: string;
  awal?: { id: number; jenis: JenisBerkas; judul: string; link: string; keterangan: string };
}) {
  const [jenis, setJenis] = React.useState<string>(awal?.jenis ?? "");
  const [judul, setJudul] = React.useState(awal?.judul ?? "");
  const [link, setLink] = React.useState(awal?.link ?? "");
  const [keterangan, setKeterangan] = React.useState(awal?.keterangan ?? "");
  const modeEdit = awal !== undefined;

  return (
    <Kerangka
      judul={modeEdit ? "Edit Berkas Pengajaran" : "Tambah Berkas Pengajaran"}
      judulKartu="Informasi Berkas"
      endpoint="/api/tridarma/pengajaran/berkas_pengajaran"
      id={awal?.id}
      kembaliHref={`/tridharma/pengajaran/kelas/${kelasId}`}
      kembaliLabel="Batal / Kembali ke Detail Kelas"
      tombolSimpan={modeEdit ? "Simpan Perubahan" : "Simpan Berkas"}
      pesanSukses="Berkas berhasil disimpan."
      bangunPayload={() => {
        if (!jenis) return "Pilih jenis berkas terlebih dahulu.";
        if (!/^https?:\/\/\S+$/i.test(link.trim()))
          return "Link harus berupa URL yang diawali http:// atau https://.";
        const dasar = {
          jenis,
          judul: judul.trim() || null,
          link: link.trim(),
          keterangan: keterangan.trim() || null,
        };
        // Saat tambah, kelas ditentukan dari halaman sebelumnya. Saat edit, berkas tetap di kelasnya.
        return modeEdit ? dasar : { kelas_id: kelasId, ...dasar };
      }}
    >
      {() => (
        <>
          <div className="flex flex-col gap-1.5">
            <Opsional htmlFor="kelas_info">Kelas</Opsional>
            <Input id="kelas_info" value={kelasLabel} readOnly disabled className={inputClass} />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Wajib htmlFor="jenis">Jenis Berkas</Wajib>
              <PilihanSelect id="jenis" value={jenis} onChange={setJenis} placeholder="Pilih jenis berkas">
                {JENIS_BERKAS_OPSI.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </PilihanSelect>
            </div>
            <div className="flex flex-col gap-1.5">
              <Opsional htmlFor="judul">Judul</Opsional>
              <Input
                id="judul"
                name="judul"
                maxLength={200}
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Kuis 1 Pertemuan 4"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Wajib htmlFor="link">Link Berkas</Wajib>
            <Input
              id="link"
              name="link"
              type="url"
              required
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://drive.google.com/..."
              className={inputClass}
            />
            <p className="flex items-center gap-1.5 pt-0.5 text-[13px] leading-[18px] text-[var(--color-text-secondary)]">
              <CheckCircle2 className="size-[13px] shrink-0 text-[var(--color-success-text)]" aria-hidden />
              Berkas tidak diunggah. Cukup tempel link (misalnya Google Drive) dan pastikan aksesnya sudah dibagikan.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Opsional htmlFor="keterangan">Keterangan</Opsional>
            <textarea
              id="keterangan"
              name="keterangan"
              rows={3}
              maxLength={1000}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan singkat (opsional)"
              className={cn(inputClass, "h-auto min-h-[88px] w-full resize-y outline-none")}
            />
          </div>
        </>
      )}
    </Kerangka>
  );
}

/* ---------- Formulir Mata Kuliah ---------- */

export function FormulirMatkul({
  awal,
}: {
  awal?: { id: number; kode: string; nama: string; sks: number };
}) {
  const [kode, setKode] = React.useState(awal?.kode ?? "");
  const [nama, setNama] = React.useState(awal?.nama ?? "");
  const [sks, setSks] = React.useState(awal ? String(awal.sks) : "");
  const modeEdit = awal !== undefined;

  return (
    <Kerangka
      judul={modeEdit ? "Edit Mata Kuliah" : "Tambah Mata Kuliah"}
      judulKartu="Informasi Mata Kuliah"
      endpoint="/api/tridarma/pengajaran/matkul"
      id={awal?.id}
      kembaliHref="/tridharma/pengajaran/matkul"
      kembaliLabel="Batal / Kembali ke Daftar Mata Kuliah"
      tombolSimpan={modeEdit ? "Simpan Perubahan" : "Simpan Mata Kuliah"}
      pesanSukses="Mata kuliah berhasil disimpan."
      bangunPayload={() => {
        if (!kode.trim()) return "Kode mata kuliah harus diisi.";
        if (!nama.trim()) return "Nama mata kuliah harus diisi.";
        if (!/^\d+$/.test(sks.trim())) return "SKS harus berupa bilangan bulat.";
        return { kode: kode.trim().toUpperCase(), nama: nama.trim(), sks: Number(sks) };
      }}
    >
      {() => (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Wajib htmlFor="kode">Kode</Wajib>
            <Input
              id="kode"
              name="kode"
              required
              maxLength={30}
              value={kode}
              onChange={(e) => setKode(e.target.value.toUpperCase())}
              placeholder="Contoh: RPL201"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5 lg:col-span-2">
            <Wajib htmlFor="nama">Nama Mata Kuliah</Wajib>
            <Input
              id="nama"
              name="nama"
              required
              maxLength={200}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Rekayasa Perangkat Lunak"
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Wajib htmlFor="sks">SKS</Wajib>
            <Input
              id="sks"
              name="sks"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={24}
              value={sks}
              onChange={(e) => setSks(e.target.value)}
              placeholder="3"
              className={inputClass}
            />
          </div>
        </div>
      )}
    </Kerangka>
  );
}
