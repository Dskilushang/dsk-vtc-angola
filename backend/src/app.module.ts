import { Module, Controller, Get } from '@nestjs/common';
import { CoreModule } from './common/core.module';
import { AuthModule } from './modules/auth/auth.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { DispatchService } from './modules/dispatch/dispatch.service';
import { RidesGateway } from './modules/rides/rides.gateway';

@Controller('api/v1/public')
export class PublicConfigController {
  @Get('health')
  health() {
    return { status: 'ok', region: 'angola-platform' };
  }

  // TODO (CCT Module 2) : lire la configuration depuis la base, avec cache Redis 5 min.
  @Get('tenant-config')
  demoTenantConfig() {
    return {
      tenantSlug: 'luanda-move',
      appName: 'Luanda Move',
      currency: 'Kz',
      locale: 'pt-AO',
      primaryColor: '#E11D48',
      features: {
        priceNegotiation: true,
        femaleDriverFilter: true,
        interprovincial: true,
      },
    };
  }
}

@Module({
  imports: [CoreModule, AuthModule, PricingModule, WalletModule],
  controllers: [PublicConfigController],
  providers: [DispatchService, RidesGateway],
})
export class AppModule {}
