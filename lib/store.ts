export type BackupStatus = "success" | "failed";

export interface BackupRecord {
  id: string;
  computer: string;
  ip: string;
  status: BackupStatus;
  timestamp: string;
  path: string;
  file: string;
  size: number;
  database: string;
  message: string;
}

const MAX_RECORDS = 50;
const REDIS_KEY = "monitoring:backups";

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

const memory: BackupRecord[] = [];

function redisConfigured(): boolean {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

async function redis(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(REDIS_URL as string, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis error ${res.status}`);
  }
  const json = (await res.json()) as { result?: unknown; error?: string };
  if (json.error) {
    throw new Error(`Redis error: ${json.error}`);
  }
  return json.result;
}

export async function addRecord(record: BackupRecord): Promise<void> {
  if (redisConfigured()) {
    await redis(["LPUSH", REDIS_KEY, JSON.stringify(record)]);
    await redis(["LTRIM", REDIS_KEY, 0, MAX_RECORDS - 1]);
    return;
  }
  memory.unshift(record);
  if (memory.length > MAX_RECORDS) {
    memory.length = MAX_RECORDS;
  }
}

export async function listRecords(limit = 30): Promise<BackupRecord[]> {
  const safeLimit = Math.max(1, Math.min(limit, 100));
  if (redisConfigured()) {
    const raw = (await redis(["LRANGE", REDIS_KEY, 0, safeLimit - 1])) as
      | string[]
      | null;
    if (!raw) return [];
    return raw
      .map((item) => {
        try {
          return JSON.parse(item) as BackupRecord;
        } catch {
          return null;
        }
      })
      .filter((item): item is BackupRecord => item !== null);
  }
  return memory.slice(0, safeLimit);
}

export function isStoragePersistent(): boolean {
  return redisConfigured();
}