import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { peranPunyaDosen } from "@/lib/dosen-sesi";
import { normalizeRole } from "@/lib/rbac";
import { getSession } from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store" };

/** Profil Saya (PRD 6.5): data sesi SSO ditambah `sinta_id` dari tabel `dosen`. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { message: "Silakan login terlebih dahulu." },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    // Dicari lewat sub, bukan dosen_id di sesi, yang bisa tertinggal setelah sinta_id diisi.
    const dosen = peranPunyaDosen(session.role)
      ? await db.dosen.findUnique({ where: { user_id: session.sub }, select: { sinta_id: true } })
      : null;

    return NextResponse.json(
      {
        data: {
          sub: session.sub,
          nama: session.name,
          email: session.email,
          nip: session.nip,
          role: normalizeRole(session.role),
          sinta_id: dosen?.sinta_id ?? null,
        },
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("GET /api/profil:", error);
    return NextResponse.json(
      { message: "Gagal mengambil data profil." },
      { status: 500, headers: NO_STORE },
    );
  }
}
