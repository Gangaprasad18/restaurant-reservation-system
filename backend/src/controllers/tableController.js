const Table = require('../models/Table');
const Reservation = require('../models/Reservation');
const { AppError } = require('../middleware/errorHandler');
const { TIME_SLOTS, RESERVATION_STATUS } = require('../utils/constants');

// GET /api/tables
const getTables = async (req, res, next) => {
  try {
    const tables = await Table.find().sort({ tableNumber: 1 });
    res.status(200).json({ tables });
  } catch (err) {
    next(err);
  }
};

// GET /api/tables/available?date=YYYY-MM-DD&timeSlot=12:00-13:00&guests=4
// Returns tables that are active, meet the guest capacity, and have no active
// reservation for the requested date/time slot.
const getAvailableTables = async (req, res, next) => {
  try {
    const { date, timeSlot, guests } = req.query;

    if (!date || !timeSlot || !guests) {
      throw new AppError('date, timeSlot and guests query params are required.', 400);
    }
    if (!TIME_SLOTS.includes(timeSlot)) {
      throw new AppError('Invalid time slot.', 400);
    }
    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      throw new AppError('guests must be a positive integer.', 400);
    }

    const bookedTableIds = await Reservation.find({
      date,
      timeSlot,
      status: RESERVATION_STATUS.ACTIVE,
    }).distinct('table');

    const availableTables = await Table.find({
      isActive: true,
      capacity: { $gte: guestCount },
      _id: { $nin: bookedTableIds },
    }).sort({ capacity: 1, tableNumber: 1 });

    res.status(200).json({ availableTables });
  } catch (err) {
    next(err);
  }
};

// POST /api/tables (admin)
const createTable = async (req, res, next) => {
  try {
    const { tableNumber, capacity } = req.body;
    if (tableNumber === undefined || capacity === undefined) {
      throw new AppError('tableNumber and capacity are required.', 400);
    }
    if (capacity < 1) {
      throw new AppError('capacity must be at least 1.', 400);
    }

    const table = await Table.create({ tableNumber, capacity });
    res.status(201).json({ table });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/tables/:id (admin)
const updateTable = async (req, res, next) => {
  try {
    const { capacity, isActive, tableNumber } = req.body;
    const table = await Table.findById(req.params.id);
    if (!table) throw new AppError('Table not found.', 404);

    if (capacity !== undefined) table.capacity = capacity;
    if (isActive !== undefined) table.isActive = isActive;
    if (tableNumber !== undefined) table.tableNumber = tableNumber;

    await table.save();
    res.status(200).json({ table });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/tables/:id (admin)
const deleteTable = async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) throw new AppError('Table not found.', 404);

    const activeReservations = await Reservation.countDocuments({
      table: table._id,
      status: RESERVATION_STATUS.ACTIVE,
    });
    if (activeReservations > 0) {
      throw new AppError(
        'Cannot delete a table with active reservations. Deactivate it instead.',
        409
      );
    }

    await table.deleteOne();
    res.status(200).json({ message: 'Table deleted.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getTables, getAvailableTables, createTable, updateTable, deleteTable };
