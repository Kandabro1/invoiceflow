import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';
import type { DashboardResponse } from './dashboard.types';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  async get(@CurrentUser() user: AuthUser): Promise<DashboardResponse> {
    return this.dashboard.getDashboard(user.id);
  }
}
