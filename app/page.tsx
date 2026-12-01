"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface BackupRecord {
  id: string;
  computer: string;
  ip: string;
  status: "success" | "failed";
  timestamp: string;
  path: string;
  file: string;
  size: number;
  database: string;
  message: string;
}

interface ApiResponse {
  ok: boolean;
  persistent?: boolean;
  records?: BackupRecord[];
  error?: string;
}

const POLL_MS = 10000;

/* ---------- helpers ---------- */
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "-";
  const diff = Math.max(0, Date.now() - d);
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s} dtk lalu`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const days = Math.floor(h / 24);
  return `${days} hari lalu`;
}

/* ---------- icons ---------- */
const Icon = {
  shield: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  pc: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  ),
  net: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18" />
    </svg>
  ),
  folder: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  ),
  db: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  ),
  file: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  ),
  size: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15V4a1 1 0 0 0-1-1H8" />
      <path d="M3 9v11a1 1 0 0 0 1 1h11" />
      <path d="M10 14L21 3M21 3h-5M21 3v5" />
    </svg>
  ),
  history: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  book: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  warn: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  pulse: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h4l2-7 4 14 2-7h6" />
    </svg>
  ),
};

export default function Dashboard() {
  const [records, setRecords] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persistent, setPersistent] = useState(true);
  const [now, setNow] = useState<Date>(new Date());
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/backup?limit=30", { cache: "no-store" });
      const data = (await res.json()) as ApiResponse;
      if (!data.ok) throw new Error(data.error || "Gagal memuat data");
      setRecords(data.records ?? []);
      setPersistent(data.persistent !== false);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Koneksi ke server gagal");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const poll = setInterval(load, POLL_MS);
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, [load]);

  const latest = records[0] ?? null;

  const status: "success" | "failed" | "idle" = latest
    ? latest.status
    : "idle";

  const stats = useMemo(() => {
    const total = records.length;
    const ok = records.filter((r) => r.status === "success").length;
    const fail = records.filter((r) => r.status === "failed").length;
    const lastOk = records.find((r) => r.status === "success") ?? null;
    return { total, ok, fail, lastOk };
  }, [records]);

  const copyPath = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const heroClass = status === "success" ? "success" : status === "failed" ? "failed" : "idle";
  const heroTitle =
    status === "success"
      ? "Backup Berhasil"
      : status === "failed"
      ? "Backup Gagal"
      : "Menunggu Laporan Backup";
  const heroDesc =
    status === "success"
      ? "Data database berhasil disalin. Lokasi file backup ditampilkan di bawah untuk keperluan import & convert ke Excel."
      : status === "failed"
      ? "Proses backup terakhir dilaporkan gagal. Periksa komputer administrator dan jalankan ulang aplikasi backup."
      : "Belum ada laporan backup yang masuk. Jalankan file backup di komputer administrator, laporan akan muncul otomatis di sini.";

  return (
    <div className="wrap">
      {/* topbar */}
      <header className="topbar">
        <div className="brand">
          <div className="logo">{Icon.shield}</div>
          <div>
            <h1>Monitoring Backup Data Pasien</h1>
            <p>FPOS SALON · Database <code style={{ fontFamily: "var(--mono)", color: "var(--teal)" }}>dbsalon</code></p>
          </div>
        </div>
        <div className="topbar-right">
          <div className="clock">
            {now.toLocaleString("id-ID", {
              weekday: "long",
              day: "2-digit",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </div>
          <div className="live">
            <span className="dot" />
            Live Monitor
          </div>
        </div>
      </header>

      {/* hero: hanya tampil bila sudah ada laporan backup */}
      {latest && (
        <section className={`hero ${heroClass}`}>
          <div className="hero-top">
            <div className="status-orb">
              {status === "success" ? Icon.check : Icon.x}
            </div>
            <div className="hero-text">
              <h2>{heroTitle}</h2>
              <p>{heroDesc}</p>
            </div>
          </div>
          <div className="hero-meta">
            <span className="chip chip-ok">{Icon.check}PC Terhubung ke Monitoring</span>
            <span className="chip">{Icon.pc}{latest.computer}</span>
            {latest.ip && <span className="chip">{Icon.net}{latest.ip}</span>}
            <span className="chip">{Icon.clock}{formatDateTime(latest.timestamp)}</span>
            <span className="chip">{Icon.clock}{timeAgo(latest.timestamp)}</span>
            <span className="chip">{Icon.size}{formatBytes(latest.size)}</span>
          </div>
        </section>
      )}

      {error && (
        <div className="storage-warn" style={{ marginBottom: 24 }}>
          {Icon.warn}
          <span>Koneksi ke server bermasalah: {error}. Akan mencoba lagi otomatis…</span>
        </div>
      )}

      {!persistent && latest && (
        <div className="storage-warn" style={{ marginBottom: 24 }}>
          {Icon.warn}
          <span>
            Mode penyimpanan sementara (memori). Data bisa hilang saat server restart. Aktifkan
            Upstash Redis agar laporan tersimpan permanen.
          </span>
        </div>
      )}

      {/* tabel keterangan monitoring */}
      <section className="panel table-panel">
        <h3>{Icon.pulse}Keterangan Monitoring</h3>
        {!latest && !loading && (
          <div className="standby-note">
            {Icon.clock}
            Standby — belum ada backup yang dijalankan. Menunggu laporan dari komputer administrator…
          </div>
        )}
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Komponen</th>
                <th>Status</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{Icon.pc}Aplikasi</td>
                <td><span className="badge badge-info">Aktif</span></td>
                <td>FPOS SALON — sistem kasir &amp; data pasien</td>
              </tr>
              <tr>
                <td>{Icon.db}Database</td>
                <td><span className="badge badge-info">Terdaftar</span></td>
                <td>{latest?.database ?? "dbsalon"} (MySQL 5.0)</td>
              </tr>
              <tr>
                <td>{Icon.pc}Komputer</td>
                <td>
                  {latest ? (
                    <span className="badge badge-ok">Terhubung</span>
                  ) : (
                    <span className="badge badge-wait">Menunggu</span>
                  )}
                </td>
                <td>{latest?.computer ?? "Belum terdeteksi"}</td>
              </tr>
              <tr>
                <td>{Icon.net}Alamat IP</td>
                <td>
                  {latest ? (
                    <span className="badge badge-ok">Terhubung</span>
                  ) : (
                    <span className="badge badge-wait">Menunggu</span>
                  )}
                </td>
                <td className="mono">{latest?.ip || "Belum terdeteksi"}</td>
              </tr>
              <tr>
                <td>{Icon.history}Backup Terakhir</td>
                <td>
                  {latest ? (
                    latest.status === "success" ? (
                      <span className="badge badge-ok">Berhasil</span>
                    ) : (
                      <span className="badge badge-bad">Gagal</span>
                    )
                  ) : (
                    <span className="badge badge-wait">Menunggu</span>
                  )}
                </td>
                <td>{latest ? formatDateTime(latest.timestamp) : "Belum ada backup"}</td>
              </tr>
              <tr>
                <td>{Icon.file}Nama File</td>
                <td>
                  {latest ? (
                    <span className="badge badge-ok">Tersimpan</span>
                  ) : (
                    <span className="badge badge-wait">Menunggu</span>
                  )}
                </td>
                <td className="mono">
                  {latest ? `${latest.file} · ${formatBytes(latest.size)}` : "—"}
                </td>
              </tr>
              <tr>
                <td>{Icon.folder}Lokasi File</td>
                <td>
                  {latest ? (
                    <span className="badge badge-ok">Tersedia</span>
                  ) : (
                    <span className="badge badge-wait">Menunggu</span>
                  )}
                </td>
                <td>
                  {latest ? (
                    <div className="path-row">
                      <div className="path-box">{latest.path}</div>
                      <button className="copy-btn" onClick={() => copyPath(latest.path)}>
                        {copied ? Icon.check : Icon.copy}
                        {copied ? "Tersalin" : "Copy"}
                      </button>
                    </div>
                  ) : (
                    "Belum ada lokasi backup"
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* lower */}
      <section className="lower">
        <div className="panel">
          <h3>{Icon.history}Riwayat Backup Terakhir</h3>
          {loading && records.length === 0 ? (
            <div className="empty">Memuat data…</div>
          ) : records.length === 0 ? (
            <div className="empty">
              {Icon.history}
              <div>Belum ada riwayat backup.</div>
            </div>
          ) : (
            <ul className="timeline">
              {records.map((r) => (
                <li className="tl-item" key={r.id}>
                  <div className={`tl-marker ${r.status}`}>
                    {r.status === "success" ? Icon.check : Icon.x}
                  </div>
                  <div className="tl-body">
                    <div className="tl-title">
                      <span>{r.status === "success" ? "Backup Berhasil" : "Backup Gagal"}</span>
                      <span className="when">{timeAgo(r.timestamp)}</span>
                    </div>
                    <div className="tl-path">{r.path}</div>
                    <div className="tl-tags">
                      <span className="tl-tag">{r.computer}</span>
                      {r.ip && <span className="tl-tag">{r.ip}</span>}
                      <span className="tl-tag">{formatBytes(r.size)}</span>
                      <span className="tl-tag">{formatDateTime(r.timestamp)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel">
          <h3>{Icon.book}Cara Import & Convert ke Excel</h3>
          <ol className="steps">
            <li>
              <div>
                <b>Buka lokasi file backup</b>
                <p>Salin path di atas, tempel di File Explorer untuk melihat folder hasil backup.</p>
              </div>
            </li>
            <li>
              <div>
                <b>Import ke MySQL</b>
                <p>
                  Ekstrak <code>data.rar</code> lalu salin isi folder <code>dbsalon</code> ke
                  <code> C:\Program Files\MySQL\MySQL Server 5.0\data</code>.
                </p>
              </div>
            </li>
            <li>
              <div>
                <b>Jalankan aplikasi FPOS SALON</b>
                <p>Buka FPOS SALON, data pasien sudah kembali seperti saat backup.</p>
              </div>
            </li>
            <li>
              <div>
                <b>Convert ke Excel</b>
                <p>
                  Gunakan menu Export / <code>TOOLS\TARIK DATA.exe</code> untuk mengubah data ke
                  format Excel (`.xls`).
                </p>
              </div>
            </li>
          </ol>

          <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <span className="chip">{Icon.check}{stats.ok} Berhasil</span>
            <span className="chip" style={{ color: stats.fail ? "#fca5a5" : undefined }}>
              {Icon.x}{stats.fail} Gagal
            </span>
            <span className="chip">{Icon.history}{stats.total} Total</span>
          </div>
        </div>
      </section>

      <footer className="footer">
        Monitoring Backup Data Pasien
        <span className="sep">·</span>
        Auto-refresh tiap {POLL_MS / 1000} detik
        <span className="sep">·</span>
        FPOS SALON — dbsalon
      </footer>
    </div>
  );
}