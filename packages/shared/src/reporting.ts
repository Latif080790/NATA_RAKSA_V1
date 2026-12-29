import { z } from "zod";
import { BaliZoneSchema } from "./enums.js";

export const NotificationMomentSchema = z.enum([
  "TICKET_P1_P2_CREATED",
  "RAB_MAGIC_LINK_REQUIRED",
  "DEPOSIT_LOW_20_PCT",
  "MONTHLY_EXECUTIVE_REPORT_READY",
]);
export type NotificationMoment = z.infer<typeof NotificationMomentSchema>;

export const OutboxStatusSchema = z.enum(["PENDING", "PROCESSED", "DLQ"]);
export type OutboxStatus = z.infer<typeof OutboxStatusSchema>;

export const DeliveryChannelSchema = z.enum(["WHATSAPP", "EMAIL", "PORTAL_INBOX"]);
export type DeliveryChannel = z.infer<typeof DeliveryChannelSchema>;

export interface OutboxEventRecord {
  id: string;
  tenantId: string;
  eventType: NotificationMoment;
  recipientPhone: string;
  recipientEmail: string;
  title: string;
  body: string;
  idempotencyKey: string;
  status: OutboxStatus;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  deliveredChannels: DeliveryChannel[];
  lastError: string | null;
  createdAt: string;
}

export interface PortalInboxItem {
  id: string;
  tenantId: string;
  eventType: NotificationMoment;
  title: string;
  body: string;
  fallbackUsed: boolean;
  createdAt: string;
}

export interface ExecutiveDashboardSummary {
  tenantId: string;
  yearMonth: string;
  totalOutlets: number;
  activeRetainerOutlets: number;
  slaCompliancePct: number;
  assetHealth: {
    red: number;
    yellow: number;
    green: number;
  };
  wallet: {
    postedBalanceIdr: number;
    activeHoldsIdr: number;
    availableBalanceIdr: number;
  };
  zoneBreakdown: Array<{
    zone: z.infer<typeof BaliZoneSchema>;
    outletCount: number;
    activeCount: number;
  }>;
}
