import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { LoginRequestSchema, type AuthUser, type LoginRequest } from "@nata-raksa/shared";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AuthService } from "./auth.service.js";

const REFRESH_COOKIE_NAME = "nr_refresh_token";

export interface AuthUserRepository {
  findByEmail(email: string): Promise<{ user: AuthUser; passwordHash: string } | null>;
}

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(LoginRequestSchema)) _body: LoginRequest,
    @Res({ passthrough: true }) _reply: FastifyReply
  ): Promise<{ message: string }> {
    // Phase 1 (T1.1 + T1.5) connects this endpoint to the PostgreSQL `users` table via withTenantTx.
    throw new UnauthorizedException("Repository user PostgreSQL akan dihubungkan di Phase 1 (T1.1)");
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply
  ): Promise<{ accessToken: string; expiresInSeconds: number }> {
    const refreshToken = (request.cookies as Record<string, string | undefined> | undefined)?.[
      REFRESH_COOKIE_NAME
    ];
    if (!refreshToken) {
      throw new UnauthorizedException("Refresh token tidak ditemukan");
    }

    const user = await this.authService.verifyRefreshToken(refreshToken);
    const pair = await this.authService.issueTokens(user);
    this.setRefreshCookie(reply, pair.refreshToken);

    return {
      accessToken: pair.accessToken,
      expiresInSeconds: pair.expiresInSeconds,
    };
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Res({ passthrough: true }) reply: FastifyReply): Promise<void> {
    reply.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE !== "false",
      sameSite: "lax",
      path: "/api/auth",
    });
  }

  private setRefreshCookie(reply: FastifyReply, token: string): void {
    reply.setCookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE !== "false",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 604800),
    });
  }
}
