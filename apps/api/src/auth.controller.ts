import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException } from '@nestjs/common';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { Response } from 'express';
import { Public } from './common/public.decorator';
import { CurrentUser, RequestUser } from './common/current-user.decorator';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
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
