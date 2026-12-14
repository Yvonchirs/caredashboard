import { Module } from '@nestjs/common';
import { AdvanceRequestsController, FundCodesController, MealRatesController } from './expenses.controller.js';
import { ExpensesService } from './expenses.service.js';

@Module({ controllers: [MealRatesController, FundCodesController, AdvanceRequestsController], providers: [ExpensesService] })
export class ExpensesModule {}
