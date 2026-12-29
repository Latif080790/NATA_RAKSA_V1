import crypto from "node:crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  DeliveryChannel,
  NotificationMoment,
  OutboxEventRecord,
  PortalInboxItem,
} from "@nata-raksa/shared";

export interface NotificationTransport {
  sendWhatsApp(phone: string, title: string, body: string): Promise<void>;
  sendEmail(email: string, title: string, body: string): Promise<void>;
}

const DEFAULT_TRANSPORT: NotificationTransport = {
  async sendWhatsApp() {
    // Production wires WhatsApp Cloud API; local dev succeeds cleanly
  },
  async sendEmail() {
    // Production wires Resend/SMTP; local dev succeeds cleanly
  },
};

@Injectable()
export class OutboxWorkerService {
  private readonly events = new Map<string, OutboxEventRecord>();
  private readonly idempotencyIndex = new Map<string, string>();
  private readonly portalInbox: PortalInboxItem[] = [];

  enqueueNotification(
    input: {
      tenantId: string;
      eventType: NotificationMoment;
      recipientPhone: string;
      recipientEmail: string;
      title: string;
      body: string;
      idempotencyKey: string;
      maxAttempts?: number;
    },
    now = new Date()
  ): { event: OutboxEventRecord; deduplicated: boolean } {
    const existingId = this.idempotencyIndex.get(input.idempotencyKey);
    if (existingId) {
      return { event: this.events.get(existingId)!, deduplicated: true };
    }

    const iso = now.toISOString();
    const record: OutboxEventRecord = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      eventType: input.eventType,
      recipientPhone: input.recipientPhone,
      recipientEmail: input.recipientEmail,
      title: input.title,
      body: input.body,
      idempotencyKey: input.idempotencyKey,
      status: "PENDING",
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      nextRetryAt: iso,
      deliveredChannels: [],
      lastError: null,
      createdAt: iso,
    };

    this.events.set(record.id, record);
    this.idempotencyIndex.set(input.idempotencyKey, record.id);
    return { event: record, deduplicated: false };
  }

  /**
   * Processes due PENDING outbox events with WA -> Email + Portal Inbox fallback,
   * exponential backoff + jitter, and DLQ routing (T7.1 & T7.2).
   */
  async processDueEvents(
    transport: NotificationTransport = DEFAULT_TRANSPORT,
    now = new Date()
  ): Promise<{ processed: number; retried: number; dlq: number }> {
    let processed = 0;
    let retried = 0;
    let dlq = 0;

    for (const event of this.events.values()) {
      if (event.status !== "PENDING") continue;
      if (new Date(event.nextRetryAt).getTime() > now.getTime()) continue;

      const attempts = event.attempts + 1;
      const deliveredChannels: DeliveryChannel[] = [];
      let fallbackUsed = false;

      try {
        try {
          await transport.sendWhatsApp(event.recipientPhone, event.title, event.body);
          deliveredChannels.push("WHATSAPP");
        } catch {
          // Automatic fallback to Transactional Email (Resend/SMTP)
          fallbackUsed = true;
          await transport.sendEmail(event.recipientEmail, event.title, event.body);
          deliveredChannels.push("EMAIL");
        }

        // Always publish to Portal Inbox so clients never miss critical alerts
        this.portalInbox.push({
          id: crypto.randomUUID(),
          tenantId: event.tenantId,
          eventType: event.eventType,
          title: event.title,
          body: event.body,
          fallbackUsed,
          createdAt: now.toISOString(),
        });
        deliveredChannels.push("PORTAL_INBOX");

        this.events.set(event.id, {
          ...event,
          attempts,
          status: "PROCESSED",
          deliveredChannels,
          lastError: null,
        });
        processed += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Delivery failed";
        if (attempts >= event.maxAttempts) {
          this.events.set(event.id, {
            ...event,
            attempts,
            status: "DLQ",
            lastError: message,
          });
          dlq += 1;
        } else {
          // Exponential backoff (base 1000ms * 2^attempt) + bounded jitter (0-250ms)
          const backoffMs = 1000 * Math.pow(2, attempts) + (attempts * 73) % 250;
          this.events.set(event.id, {
            ...event,
            attempts,
            status: "PENDING",
            nextRetryAt: new Date(now.getTime() + backoffMs).toISOString(),
            lastError: message,
          });
          retried += 1;
        }
      }
    }

    return { processed, retried, dlq };
  }

  replayDlqEvent(tenantId: string, eventId: string, now = new Date()): OutboxEventRecord {
    const event = this.events.get(eventId);
    if (!event || event.tenantId !== tenantId) {
      throw new NotFoundException("Event DLQ tidak ditemukan");
    }
    const replayed: OutboxEventRecord = {
      ...event,
      status: "PENDING",
      attempts: 0,
      nextRetryAt: now.toISOString(),
      lastError: null,
    };
    this.events.set(eventId, replayed);
    return replayed;
  }

  listEvents(tenantId: string): OutboxEventRecord[] {
    return Array.from(this.events.values()).filter((e) => e.tenantId === tenantId);
  }

  listPortalInbox(tenantId: string): PortalInboxItem[] {
    return this.portalInbox.filter((i) => i.tenantId === tenantId);
  }
}
