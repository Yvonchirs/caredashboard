import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ActivitiesModule } from './activities/activities.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';
import ormConfig from './mikro-orm.config.js';
import { MailModule } from './mail/mail.module.js';
import { NoticesModule } from './notices/notices.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { TravelModule } from './travel/travel.module.js';
import { UsersModule } from './users/users.module.js';
import { WorkStatusModule } from './work-status/work-status.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MikroOrmModule.forRoot(ormConfig),
    MailModule,
    AuthModule,
    UsersModule,
    ProjectsModule,
    ActivitiesModule,
    DashboardModule,
    NoticesModule,
    WorkStatusModule,
    TravelModule,
    ExpensesModule,
  ],
})
export class AppModule {}
