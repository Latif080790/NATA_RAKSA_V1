import argon2 from "argon2";
import { SignJWT, jwtVerify } from "jose";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthUserSchema, type AuthUser } from "@nata-raksa/shared";

const ACCESS_TTL_SECONDS = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);
const REFRESH_TTL_SECONDS = Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 604800);

function getSecret(envVar: string, fallback: string): Uint8Array {
  const value = process.env[envVar] ?? fallback;
  if (process.env.NODE_ENV === "production" && value === fallback) {
    throw new Error(`${envVar} must be configured in production`);
  }
  return new TextEncoder().encode(value);
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

@Injectable()
export class AuthService {
  private readonly accessSecret = getSecret(
    "JWT_ACCESS_SECRET",
    "dev-only-access-secret-min-32-chars-nata-raksa"
  );
  private readonly refreshSecret = getSecret(
    "JWT_REFRESH_SECRET",
    "dev-only-refresh-secret-min-32-chars-nata-raksa"
  );

  async hashPassword(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
    return argon2.verify(hash, plainPassword);
  }

  async issueTokens(user: AuthUser): Promise<TokenPair> {
    const safeUser = AuthUserSchema.parse(user);

    const accessToken = await new SignJWT({
      tenantId: safeUser.tenantId,
      email: safeUser.email,
      fullName: safeUser.fullName,
      role: safeUser.role,
      outletId: safeUser.outletId,
      typ: "access",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(safeUser.id)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
      .sign(this.accessSecret);

    const refreshToken = await new SignJWT({
      tenantId: safeUser.tenantId,
      email: safeUser.email,
      fullName: safeUser.fullName,
      role: safeUser.role,
      outletId: safeUser.outletId,
      typ: "refresh",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(safeUser.id)
      .setIssuedAt()
      .setExpirationTime(`${REFRESH_TTL_SECONDS}s`)
      .sign(this.refreshSecret);

    return { accessToken, refreshToken, expiresInSeconds: ACCESS_TTL_SECONDS };
  }

  async verifyAccessToken(token: string): Promise<AuthUser> {
    return this.verifyToken(token, this.accessSecret, "access");
  }

  async verifyRefreshToken(token: string): Promise<AuthUser> {
    return this.verifyToken(token, this.refreshSecret, "refresh");
  }

  private async verifyToken(
    token: string,
    secret: Uint8Array,
    expectedType: "access" | "refresh"
  ): Promise<AuthUser> {
    try {
      const { payload } = await jwtVerify(token, secret);
      if (payload.typ !== expectedType || typeof payload.sub !== "string") {
        throw new UnauthorizedException("Token tidak valid");
      }
      return AuthUserSchema.parse({
        id: payload.sub,
        tenantId: payload.tenantId,
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
        outletId: payload.outletId ?? null,
      });
    } catch {
      throw new UnauthorizedException("Sesi tidak valid atau kedaluwarsa");
    }
  }
}
