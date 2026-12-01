/** Largest values the Decimal columns can store, so oversized input is a 400
 * from validation instead of a database error. */
export const MONEY_MAX = 9_999_999_999.99; // Decimal(12, 2)
export const METER_MAX = 999_999_999.999; // Decimal(12, 3)
