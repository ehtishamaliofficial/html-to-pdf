import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BrowserPoolService } from './services/browser-pool.service';
import { LoggerService } from './services/logger.service';

/**
 * Root application module.
 *
 * Registers the controller, core services, and the singleton browser pool.
 */
@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService, BrowserPoolService, LoggerService],
})
export class AppModule {}
