import { defineEntity, p } from '@mikro-orm/core';
import { TravelRequest } from './travel-request.entity.js';

/** Arrival at a destination on an approved trip, signed off by the appointed authority there. */
export const TravelArrivalSchema = defineEntity({
  name: 'TravelArrival',
  properties: {
    id: p.integer().primary(),
    request: () => p.manyToOne(TravelRequest).deleteRule('cascade'),
    place: p.string(),
    /** YYYY-MM-DD and HH:mm */
    arrivalDate: p.string().length(10),
    arrivalTime: p.string().length(5),
    authorityName: p.string(),
    authorityPhone: p.string().length(30),
    /** PNG data URL drawn on the traveller's screen. */
    signature: p.text(),
    /** Where the signature was taken, when the device shared its location. */
    latitude: p.double().nullable(),
    longitude: p.double().nullable(),
    /** Metres */
    accuracy: p.double().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

export class TravelArrival extends TravelArrivalSchema.class {}
TravelArrivalSchema.setClass(TravelArrival);
