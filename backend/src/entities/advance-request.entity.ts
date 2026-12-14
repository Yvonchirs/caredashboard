import { defineEntity, p } from '@mikro-orm/core';
import { TravelRequest } from './travel-request.entity.js';
import { User } from './user.entity.js';

export const ADVANCE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type AdvanceStatus = (typeof ADVANCE_STATUSES)[number];

export type AdvanceDay = { date: string; breakfast: boolean; lunch: boolean; dinner: boolean };

/** Advance money for the meals of an approved trip, approved by the fund code's manager. */
export const AdvanceRequestSchema = defineEntity({
  name: 'AdvanceRequest',
  properties: {
    id: p.integer().primary(),
    travel: () => p.manyToOne(TravelRequest).deleteRule('cascade'),
    requester: () => p.manyToOne(User).deleteRule('cascade'),
    /** The fund code's manager when the request was submitted. */
    approver: () => p.manyToOne(User).deleteRule('cascade'),
    fundCode: p.string().length(40),
    /** One entry per day of the trip, with the meals asked for. */
    days: p.json<AdvanceDay[]>(),
    // Rates (RWF) in force when submitted, so later rate changes don't alter the request.
    breakfastRate: p.integer(),
    lunchRate: p.integer(),
    dinnerRate: p.integer(),
    total: p.integer(),
    status: p.enum(ADVANCE_STATUSES).default('pending').index(),
    decisionComment: p.text().nullable(),
    decidedAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class AdvanceRequest extends AdvanceRequestSchema.class {}
AdvanceRequestSchema.setClass(AdvanceRequest);
