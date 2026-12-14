import { defineEntity, p } from '@mikro-orm/core';

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

/** Amount (RWF) paid for one meal in a travel advance, set by admins. */
export const MealRateSchema = defineEntity({
  name: 'MealRate',
  properties: {
    meal: p.enum(MEALS).primary(),
    amount: p.integer().default(0),
    updatedAt: p.datetime().onCreate(() => new Date()).onUpdate(() => new Date()),
  },
});

export class MealRate extends MealRateSchema.class {}
MealRateSchema.setClass(MealRate);
