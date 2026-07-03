const mongoose = require('mongoose');
const { TIME_SLOTS, RESERVATION_STATUS } = require('../utils/constants');

const reservationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    date: { type: String, required: true }, // stored as 'YYYY-MM-DD' for simple, unambiguous comparison
    timeSlot: { type: String, enum: TIME_SLOTS, required: true },
    guests: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: Object.values(RESERVATION_STATUS),
      default: RESERVATION_STATUS.ACTIVE,
    },
  },
  { timestamps: true }
);

// Prevents the same table from being double-booked for the same date/slot at the DB level,
// as a second line of defense in addition to the application-level check in the controller.
reservationSchema.index(
  { table: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { status: RESERVATION_STATUS.ACTIVE },
  }
);

module.exports = mongoose.model('Reservation', reservationSchema);
