import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import {
  RecordOutletSignatureSchema,
  ReviewQcSchema,
  SubmitFieldProofSchema,
  type RecordOutletSignatureInput,
  type ReviewQcInput,
  type SubmitFieldProofInput,
} from "@nata-raksa/shared";
import { Roles } from "../auth/rbac.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { FieldService } from "./field.service.js";

@Controller("tenants/:tenantId/field")
export class FieldController {
  constructor(private readonly fieldService: FieldService) {}

  @Post("submissions")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN")
  submitProof(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(SubmitFieldProofSchema)) body: SubmitFieldProofInput
  ) {
    return this.fieldService.submitFieldProof(tenantId, body, "technician");
  }

  @Get("submissions")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN", "OUTLET_MANAGER")
  listSubmissions(@Param("tenantId") tenantId: string) {
    return this.fieldService.listSubmissions(tenantId);
  }

  @Patch("submissions/:submissionId/signature")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC", "TECHNICIAN", "OUTLET_MANAGER")
  recordSignature(
    @Param("tenantId") tenantId: string,
    @Param("submissionId") submissionId: string,
    @Body(new ZodValidationPipe(RecordOutletSignatureSchema)) body: RecordOutletSignatureInput
  ) {
    return this.fieldService.recordOutletSignature(tenantId, submissionId, body);
  }

  @Patch("submissions/:submissionId/qc")
  @Roles("OWNER_ADMIN", "TECHNICAL_PIC")
  reviewQc(
    @Param("tenantId") tenantId: string,
    @Param("submissionId") submissionId: string,
    @Body(new ZodValidationPipe(ReviewQcSchema)) body: ReviewQcInput
  ) {
    return this.fieldService.reviewQc(tenantId, submissionId, body, "technical-pic");
  }
}
