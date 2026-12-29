import type { OfflineQueueState } from "@nata-raksa/shared";

const FORBIDDEN_CREDENTIAL_KEYS = [
  "refreshToken",
  "accessToken",
  "password",
  "passwordHash",
  "authorization",
];

export interface OfflineQueueItem {
  clientOperationId: string;
  workOrderId: string;
  kind: "FIELD_PROOF" | "OUTLET_SIGNATURE" | "CLOCK_STOP_REQUEST";
  payload: Record<string, unknown>;
  state: OfflineQueueState;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QueueStorageAdapter {
  readAll(): OfflineQueueItem[];
  writeAll(items: OfflineQueueItem[]): void;
}

export class MemoryQueueStorage implements QueueStorageAdapter {
  private data: OfflineQueueItem[] = [];
  readAll(): OfflineQueueItem[] {
    return this.data.map((i) => ({ ...i }));
  }
  writeAll(items: OfflineQueueItem[]): void {
    this.data = items.map((i) => ({ ...i }));
  }
}

export function createBrowserStorageAdapter(key = "nr_offline_queue_v2"): QueueStorageAdapter {
  return {
    readAll(): OfflineQueueItem[] {
      if (typeof globalThis.localStorage === "undefined") return [];
      const raw = globalThis.localStorage.getItem(key);
      if (!raw) return [];
      try {
        return JSON.parse(raw) as OfflineQueueItem[];
      } catch {
        return [];
      }
    },
    writeAll(items: OfflineQueueItem[]): void {
      if (typeof globalThis.localStorage === "undefined") return;
      globalThis.localStorage.setItem(key, JSON.stringify(items));
    },
  };
}

function assertNoCredentials(payload: Record<string, unknown>): void {
  const json = JSON.stringify(payload);
  for (const forbidden of FORBIDDEN_CREDENTIAL_KEYS) {
    if (json.includes(`"${forbidden}"`)) {
      throw new Error(`Dilarang menyimpan kredensial (${forbidden}) di penyimpanan offline`);
    }
  }
}

/**
 * Offline-First Field Mutation Queue (PRD Bab 7.2 & Bab 8.3).
 * Never removes an item until server returns explicit 200 OK acknowledgment.
 */
export class FieldOfflineQueue {
  constructor(private readonly storage: QueueStorageAdapter) {}

  list(): OfflineQueueItem[] {
    return this.storage.readAll();
  }

  pendingCount(): number {
    return this.list().filter((i) => i.state !== "acknowledged").length;
  }

  enqueue(
    item: Pick<OfflineQueueItem, "clientOperationId" | "workOrderId" | "kind" | "payload">,
    now = new Date()
  ): OfflineQueueItem {
    assertNoCredentials(item.payload);
    const items = this.list();
    const existing = items.find((i) => i.clientOperationId === item.clientOperationId);
    if (existing) return existing;

    const iso = now.toISOString();
    const record: OfflineQueueItem = {
      ...item,
      state: "queued",
      attempts: 0,
      lastError: null,
      createdAt: iso,
      updatedAt: iso,
    };
    this.storage.writeAll([...items, record]);
    return record;
  }

  async flush(
    send: (item: OfflineQueueItem) => Promise<{ ok: boolean; status: number; error?: string }>,
    now = new Date()
  ): Promise<{ acknowledged: number; failed: number }> {
    const items = this.list();
    let acknowledged = 0;
    let failed = 0;

    const updated: OfflineQueueItem[] = [];
    for (const item of items) {
      if (item.state === "acknowledged") continue;

      const attempting: OfflineQueueItem = {
        ...item,
        state: "uploading",
        attempts: item.attempts + 1,
        updatedAt: now.toISOString(),
      };

      try {
        const res = await send(attempting);
        if (res.ok && res.status === 200) {
          acknowledged += 1;
          // Only drop from active queue after explicit 200 OK acknowledgment
          continue;
        }
        failed += 1;
        updated.push({
          ...attempting,
          state: "failed_retryable",
          lastError: res.error ?? `HTTP ${res.status}`,
          updatedAt: now.toISOString(),
        });
      } catch (err) {
        failed += 1;
        updated.push({
          ...attempting,
          state: "failed_retryable",
          lastError: err instanceof Error ? err.message : "Network offline",
          updatedAt: now.toISOString(),
        });
      }
    }

    this.storage.writeAll(updated);
    return { acknowledged, failed };
  }
}
