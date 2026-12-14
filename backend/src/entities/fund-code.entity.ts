import { defineEntity, p } from '@mikro-orm/core';
import { User } from './user.entity.js';

/** A fund code (agreement or award number) and the person who approves spending against it. */
export const FundCodeSchema = defineEntity({
  name: 'FundCode',
  properties: {
    id: p.integer().primary(),
    /** Stored upper-case without spaces, so "ca 792" matches "CA792". */
    code: p.string().length(40).unique(),
    name: p.string().length(160).nullable(),
    manager: () => p.manyToOne(User).nullable().deleteRule('set null'),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class FundCode extends FundCodeSchema.class {}
FundCodeSchema.setClass(FundCode);

export const normalizeFundCode = (code: string) => code.toUpperCase().replace(/\s+/g, '');
