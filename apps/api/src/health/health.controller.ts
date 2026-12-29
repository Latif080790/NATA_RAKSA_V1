import { Controller, Get } from "@nestjs/common";
import { APP_TIMEZONE } from "@nata-raksa/shared";

@Controller("health")
export class HealthController {
  @Get()
  check(): { status: "ok"; service: string; timezone: string; timestamp: string } {
    return {
      status: "ok",
      service: "nata-raksa-api",
      timezone: APP_TIMEZONE,
      timestamp: new Date().toISOString(),
    };
  }
}
