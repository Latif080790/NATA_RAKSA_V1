import { describe, expect, it } from "vitest";
import { FieldOfflineQueue, MemoryQueueStorage } from "./offline-queue.js";

describe("FieldOfflineQueue resilience & security (T6.1 & T6.7)", () => {
  it("forbids storing refresh tokens or credentials in offline storage", () => {
    const queue = new FieldOfflineQueue(new MemoryQueueStorage());
    expect(() =>
      queue.enqueue({
        clientOperationId: "11111111-1111-4111-8111-111111111111",
        workOrderId: "22222222-2222-4222-8222-222222222222",
        kind: "FIELD_PROOF",
        payload: { refreshToken: "secret-jwt" },
      })
    ).toThrow(/kredensial/i);
  });

  it("persists items across simulated tab kill/restart and only removes after 200 OK ack", async () => {
    const backingStore = new MemoryQueueStorage();
    const queueBeforeCrash = new FieldOfflineQueue(backingStore);

    queueBeforeCrash.enqueue({
      clientOperationId: "33333333-3333-4333-8333-333333333333",
      workOrderId: "44444444-4444-4444-8444-444444444444",
      kind: "FIELD_PROOF",
      payload: { workNotes: "Ganti seal pompa", photoCount: 2 },
    });

    // Simulate network failure -> stays in queue as failed_retryable
    const failResult = await queueBeforeCrash.flush(async () => ({
      ok: false,
      status: 503,
      error: "Offline 4G timeout",
    }));
    expect(failResult.failed).toBe(1);
    expect(queueBeforeCrash.pendingCount()).toBe(1);

    // Simulate browser tab kill & restart reading same persistent storage
    const queueAfterRestart = new FieldOfflineQueue(backingStore);
    expect(queueAfterRestart.pendingCount()).toBe(1);
    expect(queueAfterRestart.list()[0]?.state).toBe("failed_retryable");

    // Network recovers -> 200 OK removes item from pending queue
    const okResult = await queueAfterRestart.flush(async () => ({ ok: true, status: 200 }));
    expect(okResult.acknowledged).toBe(1);
    expect(queueAfterRestart.pendingCount()).toBe(0);
  });
});
