import { Module } from '@nestjs/common';
import { ExpenseRequestsController, FundCodesController, MealRatesController } from './expenses.controller.js';
import { ExpensesService } from './expenses.service.js';

@Module({ controllers: [MealRatesController, FundCodesController, ExpenseRequestsController], providers: [ExpensesService] })
export class ExpensesModule {}
