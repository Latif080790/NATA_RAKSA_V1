import { describe, expect, it } from "vitest";
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "./auth.service.js";
import { RbacGuard, ROLES_KEY } from "./rbac.guard.js";
import type { AuthUser, UserRole } from "@nata-raksa/shared";

const sampleUser: AuthUser = {
  id: "33333333-3333-4333-8333-333333333333",
  tenantId: "11111111-1111-4111-8111-111111111111",
  email: "tech@nataraksa.id",
  fullName: "Made Teknisi",
  role: "TECHNICIAN",
  outletId: null,
};

function makeContext(user: AuthUser | undefined, roles?: UserRole[]): {
  ctx: ExecutionContext;
  reflector: Reflector;
} {
  const reflector = new Reflector();
  reflector.getAllAndOverride = ((key: string) =>
    key === ROLES_KEY ? roles : undefined) as Reflector["getAllAndOverride"];
  const ctx = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
  return { ctx, reflector };
}

describe("AuthService & RbacGuard (T0.6)", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const auth = new AuthService();
    const hash = await auth.hashPassword("SandiKuat#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await auth.verifyPassword(hash, "SandiKuat#2026")).toBe(true);
    expect(await auth.verifyPassword(hash, "salah")).toBe(false);
  });

  it("issues and verifies separate access and refresh JWTs", async () => {
    const auth = new AuthService();
    const pair = await auth.issueTokens(sampleUser);
    expect(pair.expiresInSeconds).toBe(900);

    const decodedAccess = await auth.verifyAccessToken(pair.accessToken);
    expect(decodedAccess.role).toBe("TECHNICIAN");
    expect(decodedAccess.tenantId).toBe(sampleUser.tenantId);

    const decodedRefresh = await auth.verifyRefreshToken(pair.refreshToken);
    expect(decodedRefresh.id).toBe(sampleUser.id);

    await expect(auth.verifyAccessToken(pair.refreshToken)).rejects.toThrow(UnauthorizedException);
  });

  it("enforces 6-role RBAC and blocks TECHNICIAN from FINANCE endpoints", () => {
    const { ctx: deniedCtx, reflector: r1 } = makeContext(sampleUser, ["FINANCE", "OWNER_ADMIN"]);
    expect(() => new RbacGuard(r1).canActivate(deniedCtx)).toThrow(ForbiddenException);

    const { ctx: okCtx, reflector: r2 } = makeContext(sampleUser, ["TECHNICIAN", "TECHNICAL_PIC"]);
    expect(new RbacGuard(r2).canActivate(okCtx)).toBe(true);

    const { ctx: anonCtx, reflector: r3 } = makeContext(undefined, ["OWNER_ADMIN"]);
    expect(() => new RbacGuard(r3).canActivate(anonCtx)).toThrow(UnauthorizedException);
  });
});
