import { BadRequestException, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { Roles } from './common/roles.decorator';
import { AppRole } from '@prisma/client';

const managers = [AppRole.system_admin, AppRole.ict_admin, AppRole.finance_officer];
const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

@Controller('uploads')
export class StorageController {
  @Post()
  @Roles(...managers)
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: process.env.UPLOAD_DIR ?? './uploads',
      filename: (_request, file, callback) => callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => callback(null, allowed.has(file.mimetype)),
  }))
  upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('A JPEG, PNG, WebP, or PDF file under 10 MB is required');
    return { path: `/uploads/${file.filename}`, file_name: file.originalname, file_size: file.size, mime_type: file.mimetype };
  }
}
