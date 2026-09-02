import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException } from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Response } from 'express';
import { AppRole } from '@prisma/client';
import { Public } from './common/public.decorator';
import { CurrentUser, RequestUser } from './common/current-user.decorator';
import { Roles } from './common/roles.decorator';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
}

class RegisterDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
  @IsString() fullName!: string;
  @IsOptional() @IsString() employeeNo?: string;
  @IsOptional() role?: AppRole;
  @IsOptional() @IsString() positionId?: string;
  @IsOptional() @IsString() departmentId?: string;
  @IsOptional() @IsString() locationId?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() notes?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @HttpCode(200)
  @Post('login')
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    return this.respondWithSession(await this.auth.login(body), response);
  }

  @Roles(AppRole.system_admin, AppRole.SUPER_USER, AppRole.SYSTEM_ADMINISTRATOR, AppRole.ict_admin)
  @HttpCode(201)
  @Post('register')
  async register(@Body() body: RegisterDto, @CurrentUser() actor: RequestUser) {
    return this.auth.createUser({
      email: body.email,
      password: body.password,
      fullName: body.fullName,
      employeeNo: body.employeeNo,
      role: body.role,
      positionId: body.positionId,
      departmentId: body.departmentId,
      locationId: body.locationId,
      phone: body.phone,
      notes: body.notes,
    });
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Res({ passthrough: true }) response: Response, @Body() _body: unknown, @CurrentUser() _user?: RequestUser) {
    const refreshToken = response.req.cookies?.refresh_token as string | undefined;
    if (!refreshToken) throw new UnauthorizedException('No refresh token');
    const userId = await this.auth.readRefreshToken(refreshToken);
    return this.respondWithSession(await this.auth.refresh(userId, refreshToken), response);
  }

  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.auth.me(user.id);
  }

  @HttpCode(204)
  @Post('logout')
  async logout(@CurrentUser() user: RequestUser, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(user.id);
    this.clearCookies(response);
  }

  private respondWithSession(session: Awaited<ReturnType<AuthService['createSession']>>, response: Response) {
    const secure = process.env.COOKIE_SECURE === 'true';
    const options = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
    response.cookie('access_token', session.accessToken, { ...options, maxAge: 15 * 60 * 1000 });
    response.cookie('refresh_token', session.refreshToken, { ...options, maxAge: 7 * 24 * 60 * 60 * 1000 });
    return session.identity;
  }

  private clearCookies(response: Response) {
    response.clearCookie('access_token', { path: '/' });
    response.clearCookie('refresh_token', { path: '/' });
  }
}
