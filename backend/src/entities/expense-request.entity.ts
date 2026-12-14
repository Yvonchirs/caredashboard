import { defineEntity, p } from '@mikro-orm/core';
import { TravelRequest } from './travel-request.entity.js';
import { User } from './user.entity.js';

/** checking: waiting for a controller; pending: checked, waiting for the fund code manager; returned: sent back for changes. */
export const EXPENSE_STATUSES = ['checking', 'pending', 'returned', 'approved', 'rejected', 'cancelled'] as const;
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number];

/** advance: paid before or during the trip; reimbursement: claimed once the trip is over. */
export const EXPENSE_KINDS = ['advance', 'reimbursement'] as const;
export type ExpenseKind = (typeof EXPENSE_KINDS)[number];

export const EXPENSE_ACTIONS = ['submitted', 'checked', 'returned', 'resubmitted', 'approved', 'rejected', 'cancelled'] as const;
export type ExpenseAction = (typeof EXPENSE_ACTIONS)[number];

/** One step in a request's history; the name is kept as it was at the time. */
export type ExpenseEvent = { action: ExpenseAction; by: { id: number; name: string }; at: string; comment: string | null };

export type ExpenseDay = { date: string; breakfast: boolean; lunch: boolean; dinner: boolean };

/** Meal money for an approved trip, approved by the fund code's manager. */
export const ExpenseRequestSchema = defineEntity({
  name: 'ExpenseRequest',
  properties: {
    id: p.integer().primary(),
    kind: p.enum(EXPENSE_KINDS).default('advance'),
    travel: () => p.manyToOne(TravelRequest).deleteRule('cascade'),
    requester: () => p.manyToOne(User).deleteRule('cascade'),
    /** The fund code's manager when the request was submitted. */
    approver: () => p.manyToOne(User).deleteRule('cascade'),
    fundCode: p.string().length(40),
    /** One entry per day of the trip, with the meals asked for. */
    days: p.json<ExpenseDay[]>(),
    // Rates (RWF) in force when submitted, so later rate changes don't alter the request.
    breakfastRate: p.integer(),
    lunchRate: p.integer(),
    dinnerRate: p.integer(),
    total: p.integer(),
    status: p.enum(EXPENSE_STATUSES).default('checking').index(),
    /** Controller who confirmed the request matches the policy. */
    checkedBy: () => p.manyToOne(User).nullable().deleteRule('set null'),
    checkedAt: p.datetime().nullable(),
    history: p.json<ExpenseEvent[]>().nullable(),
    decisionComment: p.text().nullable(),
    decidedAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class ExpenseRequest extends ExpenseRequestSchema.class {}
ExpenseRequestSchema.setClass(ExpenseRequest);
