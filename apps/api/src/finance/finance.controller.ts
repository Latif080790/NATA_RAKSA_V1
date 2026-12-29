import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from "@nestjs/common";
import {
  ConfirmMagicLinkSchema,
  CreateRabQuoteSchema,
  ReverseLedgerSchema,
  TopUpWalletSchema,
  VerifyReceiptDebitSchema,
  type ConfirmMagicLinkInput,
  type CreateRabQuoteInput,
  type ReverseLedgerInput,
  type TopUpWalletInput,
  type VerifyReceiptDebitInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { FinanceService } from "./finance.service.js";

@Controller("finance")
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get("tenants/:tenantId/wallet")
  @Roles("OWNER_ADMIN", "FINANCE", "CLIENT_HQ", "TECHNICAL_PIC")
  getWallet(@Param("tenantId") tenantId: string) {
    return this.financeService.getWallet(tenantId);
  }

  @Post("tenants/:tenantId/rab")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  createRab(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(CreateRabQuoteSchema)) body: CreateRabQuoteInput
  ) {
    return this.financeService.createRabQuote(tenantId, body, "technical-pic");
  }

  /**
   * Public Magic Link GET preview: strictly read-only, never mutates state (PRD Bab 2.1 #5).
   */
  @Get("magic-link/:token")
  previewMagicLink(@Param("token") token: string) {
    return this.financeService.previewMagicLink(token);
  }

  /**
   * Public Magic Link POST confirmation: explicit atomic approval (PRD Bab 2.1 #5).
   */
  @Post("magic-link/:token/confirm")
  @HttpCode(HttpStatus.OK)
  confirmMagicLink(
    @Param("token") token: string,
    @Body(new ZodValidationPipe(ConfirmMagicLinkSchema)) body: ConfirmMagicLinkInput
  ) {
    return this.financeService.confirmMagicLinkApproval(token, body);
  }

  @Post("tenants/:tenantId/ledger/debit")
  @Roles("OWNER_ADMIN", "FINANCE")
  verifyReceiptDebit(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(VerifyReceiptDebitSchema)) body: VerifyReceiptDebitInput
  ) {
    return this.financeService.verifyReceiptAndDebit(tenantId, body, "finance-verifier");
  }

  @Post("tenants/:tenantId/ledger/topup")
  @Roles("OWNER_ADMIN", "FINANCE")
  topUpWallet(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(TopUpWalletSchema)) body: TopUpWalletInput
  ) {
    return this.financeService.topUpWallet(tenantId, body, "finance-verifier");
  }

  @Post("tenants/:tenantId/ledger/reversal")
  @Roles("OWNER_ADMIN", "FINANCE")
  reverseEntry(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(ReverseLedgerSchema)) body: ReverseLedgerInput
  ) {
    return this.financeService.reverseLedgerEntry(tenantId, body, "finance-verifier");
  }

  @Get("tenants/:tenantId/retainer-billing")
  @Roles("OWNER_ADMIN", "FINANCE", "CLIENT_HQ")
  getRetainerBilling(
    @Param("tenantId") tenantId: string,
    @Query("yearMonth") yearMonth = "2027-01"
  ) {
    return this.financeService.calculateMonthlyRetainerBilling(tenantId, yearMonth);
  }
}
