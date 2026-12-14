import { SeedManager } from '@mikro-orm/seeder';
import { defineConfig } from '@mikro-orm/sqlite';
import {
  Activity,
  ExpenseRequest,
  FundCode,
  MealRate,
  Notice,
  Photo,
  Project,
  TravelRequest,
  TravelSignOff,
  User,
  WorkStatus,
} from './entities/index.js';

export default defineConfig({
  dbName: process.env.DB_NAME ?? 'care-dashboard.sqlite3',
  entities: [User, Project, Activity, Photo, Notice, WorkStatus, TravelRequest, TravelSignOff, FundCode, MealRate, ExpenseRequest],
  extensions: [SeedManager],
  debug: process.env.ORM_DEBUG === 'true',
});
