import { defineEntity, p } from '@mikro-orm/core';
import { User } from './user.entity.js';

/** A fund code that is not a project code, typed in by an admin, with the person who approves expenses charged to it. */
export const FundCodeSchema = defineEntity({
  name: 'FundCode',
  properties: {
    id: p.integer().primary(),
    /** Stored upper-case without spaces, like travel request fund codes are matched. */
    code: p.string().length(40).unique(),
    manager: () => p.manyToOne(User).deleteRule('cascade'),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class FundCode extends FundCodeSchema.class {}
FundCodeSchema.setClass(FundCode);
