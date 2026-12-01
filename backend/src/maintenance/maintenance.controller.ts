import {
  Controller,
  Post,
  Body,
  UseInterceptors,
  Get,
  Patch,
  Param,
  UploadedFiles,
  UseGuards,
  Req,
  Delete,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { MaintenanceService } from './maintenance.service';
import { IMAGE_UPLOAD_LIMITS } from '../upload/upload.service';
import { CreateMaintenanceDto } from './dto/create-maintenance.dto';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  // =========================
  // TENANT CREATE
  // =========================
  @UseGuards(AccessTokenGuard)
  @Post()
  // UploadService checks each file's bytes; multer stops oversized bodies early.
  @UseInterceptors(
    FilesInterceptor('images', 5, { limits: IMAGE_UPLOAD_LIMITS }),
  )
  async create(
    @Body() dto: CreateMaintenanceDto,
    @Req() req: any,
    @UploadedFiles()
    files?: Express.Multer.File[],
  ) {
    return this.maintenanceService.create(dto, req.user.sub, files);
  }

  // =========================
  // ADMIN FIND ALL
  // =========================
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  @Get()
  async findAll() {
    return this.maintenanceService.findAll();
  }

  // =========================
  // ADMIN UPDATE STATUS
  // =========================
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  @Patch(':id/status')
  async updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.maintenanceService.updateStatus(id, status);
  }

  // =========================
  // ADMIN ADD REPAIR LOG
  // =========================
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  @Patch(':id/repair-log')
  async addRepairLog(
    @Param('id') id: string,
    @Body('note') note: string,
    @Body('status') status?: string,
  ) {
    return this.maintenanceService.addRepairLog(id, note, status);
  }

  // =========================
  // ADMIN DELETE
  // =========================
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.maintenanceService.delete(id);
  }
}
