import { NextRequest, NextResponse } from "next/server";
import {
  addRecord,
  listRecords,
  isStoragePersistent,
  type BackupRecord,
  type BackupStatus,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function badRequest(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function clampString(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function normalizeStatus(value: unknown): BackupStatus {
  return value === "failed" ? "failed" : "success";
}

function normalizeSize(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function normalizeTimestamp(value: unknown): string {
  if (typeof value === "string") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

export async function GET(req: NextRequest) {
  try {
    const requested = Number(req.nextUrl.searchParams.get("limit") ?? "30");
    const limit = Number.isFinite(requested) ? requested : 30;
    const records = await listRecords(limit);
    return NextResponse.json({
      ok: true,
      persistent: isStoragePersistent(),
      count: records.length,
      records,
    });
  } catch (err) {
    console.error("GET /api/backup failed", err);
    return badRequest("Gagal membaca data monitoring.", 500);
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Body JSON tidak valid.");
  }

  const computer = clampString(body.computer, 120, "UNKNOWN");
  const ip = clampString(body.ip, 45);
  const path = clampString(body.path, 500);
  const status = normalizeStatus(body.status);

  if (!path) {
    return badRequest("Field 'path' (lokasi file backup) wajib diisi.");
  }

  const record: BackupRecord = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    computer,
    ip,
    status,
    timestamp: normalizeTimestamp(body.timestamp),
    path,
    file: clampString(body.file, 200, "data.rar"),
    size: normalizeSize(body.size),
    database: clampString(body.database, 120, "dbsalon"),
    message: clampString(body.message, 300, "Data berhasil di backup"),
  };

  try {
    await addRecord(record);
    return NextResponse.json({ ok: true, record }, { status: 201 });
  } catch (err) {
    console.error("POST /api/backup failed", err);
    return badRequest("Gagal menyimpan laporan backup.", 500);
  }
}