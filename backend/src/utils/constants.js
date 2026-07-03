// Fixed reservation time slots (restaurant operating hours: 11:00 - 23:00, 1-hour slots).
// Using fixed slots instead of arbitrary start/end times keeps overlap detection simple
// and avoids ambiguous partial-overlap edge cases. Documented in README as a design decision.
const TIME_SLOTS = [
  '11:00-12:00',
  '12:00-13:00',
  '13:00-14:00',
  '14:00-15:00',
  '15:00-16:00',
  '16:00-17:00',
  '17:00-18:00',
  '18:00-19:00',
  '19:00-20:00',
  '20:00-21:00',
  '21:00-22:00',
  '22:00-23:00',
];

const ROLES = {
  CUSTOMER: 'customer',
  ADMIN: 'admin',
};

const RESERVATION_STATUS = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
};

module.exports = { TIME_SLOTS, ROLES, RESERVATION_STATUS };
