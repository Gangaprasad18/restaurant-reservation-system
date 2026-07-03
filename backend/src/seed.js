// Seeds the database with a fixed set of tables and a default admin account.
// Run with: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Table = require('./models/Table');
const User = require('./models/User');
const { ROLES } = require('./utils/constants');

const TABLES = [
  { tableNumber: 1, capacity: 2 },
  { tableNumber: 2, capacity: 2 },
  { tableNumber: 3, capacity: 4 },
  { tableNumber: 4, capacity: 4 },
  { tableNumber: 5, capacity: 4 },
  { tableNumber: 6, capacity: 6 },
  { tableNumber: 7, capacity: 6 },
  { tableNumber: 8, capacity: 8 },
];

const DEFAULT_ADMIN = {
  name: 'Restaurant Admin',
  email: 'admin@restaurant.com',
  password: 'Admin@123',
  role: ROLES.ADMIN,
};

const seed = async () => {
  await connectDB();

  await Table.deleteMany({});
  await Table.insertMany(TABLES);
  console.log(`Seeded ${TABLES.length} tables.`);

  const existingAdmin = await User.findOne({ email: DEFAULT_ADMIN.email });
  if (!existingAdmin) {
    await User.create(DEFAULT_ADMIN);
    console.log(`Seeded default admin: ${DEFAULT_ADMIN.email} / ${DEFAULT_ADMIN.password}`);
  } else {
    console.log('Default admin already exists, skipping.');
  }

  await mongoose.connection.close();
  console.log('Seeding complete.');
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
