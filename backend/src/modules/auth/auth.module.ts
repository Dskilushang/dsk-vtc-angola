import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { requiredEnv } from '../../common/env';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OtpService } from './otp.service';
import { SMS_PROVIDER } from './sms/sms-provider.interface';
import { createSmsProvider } from './sms/sms-provider.factory';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: requiredEnv('JWT_ACCESS_SECRET'),
        signOptions: { algorithm: 'HS256' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    OtpService,
    JwtAuthGuard,
    { provide: SMS_PROVIDER, useFactory: createSmsProvider },
  ],
  exports: [JwtAuthGuard, JwtModule],
})
export class AuthModule {}
