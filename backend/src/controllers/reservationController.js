const Reservation = require('../models/Reservation');
const Table = require('../models/Table');
const { AppError } = require('../middleware/errorHandler');
const { TIME_SLOTS, RESERVATION_STATUS, ROLES } = require('../utils/constants');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isPastDate = (dateStr) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return target < today;
};

// POST /api/reservations (customer)
const createReservation = async (req, res, next) => {
  try {
    const { date, timeSlot, guests, tableId } = req.body;

    // --- Input validation ---
    if (!date || !timeSlot || !guests || !tableId) {
      throw new AppError('date, timeSlot, guests and tableId are all required.', 400);
    }
    if (!DATE_REGEX.test(date)) {
      throw new AppError('date must be in YYYY-MM-DD format.', 400);
    }
    if (isPastDate(date)) {
      throw new AppError('Cannot create a reservation for a past date.', 400);
    }
    if (!TIME_SLOTS.includes(timeSlot)) {
      throw new AppError(`Invalid time slot. Allowed values: ${TIME_SLOTS.join(', ')}`, 400);
    }
    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      throw new AppError('guests must be a positive integer.', 400);
    }

    // --- Business logic validation ---
    const table = await Table.findById(tableId);
    if (!table || !table.isActive) {
      throw new AppError('Selected table does not exist or is not active.', 404);
    }
    if (guestCount > table.capacity) {
      throw new AppError(
        `Table ${table.tableNumber} only seats ${table.capacity} guests, which is fewer than the ${guestCount} requested.`,
        400
      );
    }

    // Application-level conflict check (in addition to the unique DB index, which
    // is the final source of truth in case of a race between two simultaneous requests).
    const conflict = await Reservation.findOne({
      table: table._id,
      date,
      timeSlot,
      status: RESERVATION_STATUS.ACTIVE,
    });
    if (conflict) {
      throw new AppError(
        'This table is already booked for the selected date and time slot.',
        409
      );
    }

    const reservation = await Reservation.create({
      user: req.user._id,
      table: table._id,
      date,
      timeSlot,
      guests: guestCount,
    });

    const populated = await reservation.populate('table', 'tableNumber capacity');
    res.status(201).json({ reservation: populated });
  } catch (err) {
    // Handles the rare race condition where the unique index rejects a reservation
    // that passed the application-level check moments earlier.
    if (err.code === 11000) {
      return next(new AppError('This table was just booked by someone else. Please choose another.', 409));
    }
    next(err);
  }
};

// GET /api/reservations/my (customer - own reservations only)
const getMyReservations = async (req, res, next) => {
  try {
    const reservations = await Reservation.find({ user: req.user._id })
      .populate('table', 'tableNumber capacity')
      .sort({ date: -1, timeSlot: 1 });
    res.status(200).json({ reservations });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/reservations/:id (customer - own reservation only)
const cancelMyReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) throw new AppError('Reservation not found.', 404);

    if (reservation.user.toString() !== req.user._id.toString()) {
      throw new AppError('You are not authorized to cancel this reservation.', 403);
    }
    if (reservation.status === RESERVATION_STATUS.CANCELLED) {
      throw new AppError('Reservation is already cancelled.', 400);
    }

    reservation.status = RESERVATION_STATUS.CANCELLED;
    await reservation.save();
    res.status(200).json({ reservation });
  } catch (err) {
    next(err);
  }
};

// ---------- Admin ----------

// GET /api/reservations (admin - all reservations, optional ?date=YYYY-MM-DD filter)
const getAllReservations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.date) {
      if (!DATE_REGEX.test(req.query.date)) {
        throw new AppError('date must be in YYYY-MM-DD format.', 400);
      }
      filter.date = req.query.date;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const reservations = await Reservation.find(filter)
      .populate('table', 'tableNumber capacity')
      .populate('user', 'name email')
      .sort({ date: -1, timeSlot: 1 });

    res.status(200).json({ reservations });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/reservations/:id (admin - update date/timeSlot/guests/table/status)
const updateReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) throw new AppError('Reservation not found.', 404);

    const { date, timeSlot, guests, tableId, status } = req.body;

    const nextDate = date ?? reservation.date;
    const nextTimeSlot = timeSlot ?? reservation.timeSlot;
    const nextTableId = tableId ?? reservation.table.toString();
    const nextGuests = guests !== undefined ? Number(guests) : reservation.guests;

    if (date && !DATE_REGEX.test(date)) {
      throw new AppError('date must be in YYYY-MM-DD format.', 400);
    }
    if (timeSlot && !TIME_SLOTS.includes(timeSlot)) {
      throw new AppError('Invalid time slot.', 400);
    }
    if (status && ![RESERVATION_STATUS.ACTIVE, RESERVATION_STATUS.CANCELLED].includes(status)) {
      throw new AppError('Invalid status.', 400);
    }

    // Re-validate capacity/conflict only if something relevant to availability changed
    const availabilityChanged =
      date || timeSlot || tableId || (status && status !== reservation.status);

    if (availabilityChanged && (status ?? reservation.status) === RESERVATION_STATUS.ACTIVE) {
      const table = await Table.findById(nextTableId);
      if (!table || !table.isActive) {
        throw new AppError('Selected table does not exist or is not active.', 404);
      }
      if (nextGuests > table.capacity) {
        throw new AppError(
          `Table ${table.tableNumber} only seats ${table.capacity} guests.`,
          400
        );
      }

      const conflict = await Reservation.findOne({
        _id: { $ne: reservation._id },
        table: nextTableId,
        date: nextDate,
        timeSlot: nextTimeSlot,
        status: RESERVATION_STATUS.ACTIVE,
      });
      if (conflict) {
        throw new AppError(
          'This table is already booked for the selected date and time slot.',
          409
        );
      }
    }

    reservation.date = nextDate;
    reservation.timeSlot = nextTimeSlot;
    reservation.guests = nextGuests;
    reservation.table = nextTableId;
    if (status) reservation.status = status;

    await reservation.save();
    const populated = await reservation.populate([
      { path: 'table', select: 'tableNumber capacity' },
      { path: 'user', select: 'name email' },
    ]);

    res.status(200).json({ reservation: populated });
  } catch (err) {
    if (err.code === 11000) {
      return next(new AppError('This table is already booked for that date and time slot.', 409));
    }
    next(err);
  }
};

// DELETE /api/reservations/:id/admin (admin - cancel any reservation)
const adminCancelReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) throw new AppError('Reservation not found.', 404);

    reservation.status = RESERVATION_STATUS.CANCELLED;
    await reservation.save();
    res.status(200).json({ reservation });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createReservation,
  getMyReservations,
  cancelMyReservation,
  getAllReservations,
  updateReservation,
  adminCancelReservation,
};
