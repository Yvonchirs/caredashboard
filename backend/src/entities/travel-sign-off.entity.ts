import { defineEntity, p } from '@mikro-orm/core';
import { TravelRequest } from './travel-request.entity.js';

export const SIGN_OFF_KINDS = ['arrival', 'departure'] as const;
export type SignOffKind = (typeof SIGN_OFF_KINDS)[number];

/** Arrival at or departure from a destination on an approved trip, signed by the appointed authority there. */
export const TravelSignOffSchema = defineEntity({
  name: 'TravelSignOff',
  properties: {
    id: p.integer().primary(),
    request: () => p.manyToOne(TravelRequest).deleteRule('cascade'),
    kind: p.enum(SIGN_OFF_KINDS),
    place: p.string(),
    /** YYYY-MM-DD and HH:mm */
    date: p.string().length(10),
    time: p.string().length(5),
    authorityName: p.string(),
    authorityPhone: p.string().length(30),
    /** PNG data URL drawn on the traveller's screen. */
    signature: p.text(),
    /** Where the signature was taken, when the device shared its location. */
    latitude: p.double().nullable(),
    longitude: p.double().nullable(),
    /** Metres */
    accuracy: p.double().nullable(),
    /** Nearest landmark or address at the GPS position, from OpenStreetMap. */
    locationName: p.string().length(300).nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class TravelSignOff extends TravelSignOffSchema.class {}
TravelSignOffSchema.setClass(TravelSignOff);
