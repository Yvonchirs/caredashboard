import { Module } from '@nestjs/common';
import { ExpenseRequestsController, FundCodesController, MealRatesController } from './expenses.controller.js';
import { ExpensesService } from './expenses.service.js';
import { FinancePackService } from './finance-pack.service.js';

@Module({ controllers: [MealRatesController, FundCodesController, ExpenseRequestsController], providers: [ExpensesService, FinancePackService] })
export class ExpensesModule {}
