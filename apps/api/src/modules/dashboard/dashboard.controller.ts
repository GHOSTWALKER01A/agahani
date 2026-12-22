import { Controller, Get, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  overview() {
    return this.dashboard.overview();
  }

  @Get('workspace')
  workspace() {
    return this.dashboard.workspace();
  }

  @Get('workspace.xlsx')
  async workspaceWorkbook(@Res({ passthrough: false }) res: Response) {
    const buf = await this.dashboard.buildWorkspaceWorkbookBuffer();
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="agahani-master-workspace-${stamp}.xlsx"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  }

  @Roles(...WRITERS)
  @Post('workspace/snapshot')
  snapshot() {
    return this.dashboard.saveWorkspaceSnapshot();
  }
}
