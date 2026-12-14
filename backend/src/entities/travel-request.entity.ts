import { defineEntity, p } from '@mikro-orm/core';
import { User } from './user.entity.js';

/** returned: sent back by the manager for the traveller to edit and resubmit. */
export const TRAVEL_STATUSES = ['pending', 'returned', 'approved', 'rejected', 'cancelled'] as const;
export type TravelStatus = (typeof TRAVEL_STATUSES)[number];

/** A travel authorization request (Appendix 14 form): the traveller asks, their line manager approves or rejects. */
export const TravelRequestSchema = defineEntity({
  name: 'TravelRequest',
  properties: {
    id: p.integer().primary(),
    traveller: () => p.manyToOne(User).deleteRule('cascade'),
    /** The traveller's manager when the request was submitted. */
    approver: () => p.manyToOne(User).deleteRule('cascade'),
    destination: p.string(),
    purpose: p.text(),
    /** YYYY-MM-DD and HH:mm */
    departureDate: p.string().length(10).index(),
    departureTime: p.string().length(5).nullable(),
    returnDate: p.string().length(10),
    returnTime: p.string().length(5).nullable(),
    // Accounting codes the travel expenses are charged to.
    businessUnit: p.string().nullable(),
    account: p.string().nullable(),
    deptId: p.string().nullable(),
    fundCode: p.string().nullable(),
    projectId: p.string().nullable(),
    activityId: p.string().nullable(),
    sourceType: p.string().nullable(),
    category: p.string().nullable(),
    comments: p.text().nullable(),
    status: p.enum(TRAVEL_STATUSES).default('pending').index(),
    /** What the manager asked to change the last time they sent it back. */
    returnComment: p.text().nullable(),
    returnedAt: p.datetime().nullable(),
    decisionComment: p.text().nullable(),
    decidedAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class TravelRequest extends TravelRequestSchema.class {}
TravelRequestSchema.setClass(TravelRequest);
