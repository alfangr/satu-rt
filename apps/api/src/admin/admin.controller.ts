import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { houseSchema, residentSchema, settingsSchema } from '@satu-rt/shared';
import type { z } from 'zod';
import { CurrentUser, Roles } from '../auth/access.js';
import type { UserRecord } from '../auth/auth.repository.js';
import { AppError } from '../database.error.js';
import { AdminRepository } from './admin.repository.js';
import { AdminService } from './admin.service.js';

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
  return result.data;
}

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly repository: AdminRepository,
    private readonly service: AdminService,
  ) {}

  @Get('houses')
  houses() {
    return this.repository.listHouses();
  }

  @Get('houses/:id')
  async house(@Param('id', ParseUUIDPipe) id: string) {
    const house = await this.repository.findHouse(id);
    if (!house) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
    return house;
  }

  @Post('houses')
  async createHouse(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    return { id: await this.repository.saveHouse(user.id, null, parse(houseSchema, body)) };
  }

  @Patch('houses/:id')
  @HttpCode(204)
  async updateHouse(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.repository.saveHouse(user.id, id, parse(houseSchema, body));
  }

  @Post('houses/:id/residents')
  createResident(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.service.createResident(user.id, id, parse(residentSchema, body));
  }

  @Patch('residents/:id')
  @HttpCode(204)
  async updateResident(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.service.updateResident(user.id, id, parse(residentSchema, body));
  }

  @Post('residents/:id/reset-pin')
  @HttpCode(200)
  resetPin(@CurrentUser() user: UserRecord, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.resetPin(user.id, id);
  }

  @Get('settings')
  async settings() {
    return { settings: await this.repository.getSettings() };
  }

  @Put('settings')
  @HttpCode(204)
  async saveSettings(@CurrentUser() user: UserRecord, @Body() body: unknown) {
    await this.repository.saveSettings(user.id, parse(settingsSchema, body));
  }
}
