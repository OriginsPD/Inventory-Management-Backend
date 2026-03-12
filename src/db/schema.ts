import { pgTable, uuid, varchar, timestamp, pgEnum, text, integer, boolean, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Enums
export const deviceStatusEnum = pgEnum('device_status', [
  'IN_STOCK',
  'DISPATCHED',
  'TESTING',
  'DAMAGED',
  'REPLACED',
  'PROMOTIONAL',
  'RMA',
]);

export const testResultEnum = pgEnum('test_result', ['PASS', 'FAIL']);
export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'INVENTORY_OFFICER', 'VIEWER']);
export const assetTypeEnum = pgEnum('asset_type', ['TRACKER', 'SIM', 'PERIPHERAL', 'DASH_CAM', 'SD_CARD', 'PANIC_BUTTON', 'FUEL_SENSOR', 'KEYFOB', 'TRAVEL_ADAPTER']);
export const subscriptionTypeEnum = pgEnum('subscription_type', ['B2C', 'B2B']);

// Better Auth Tables

export const users = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull(),
  image: text('image'),
  role: text('role').default('VIEWER'),
  createdAt: timestamp('createdAt').notNull(),
  updatedAt: timestamp('updatedAt').notNull(),
});

export const sessions = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull(),
  updatedAt: timestamp('updatedAt').notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => users.id, { onDelete: 'cascade' }),
});

export const accounts = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull(),
  updatedAt: timestamp('updatedAt').notNull(),
});

export const verifications = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt'),
  updatedAt: timestamp('updatedAt'),
});

// Application Tables

export const deviceModels = pgTable('device_models', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  brand: varchar('brand', { length: 255 }).notNull(),
  category: varchar('category', { length: 255 }),
  assetType: assetTypeEnum('asset_type').default('TRACKER').notNull(),
  minStock: integer('min_stock').default(0).notNull(), // Added for alerts
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // For soft deletes
});

export const devices = pgTable('devices', {
  id: uuid('id').defaultRandom().primaryKey(),
  identifier: varchar('identifier', { length: 255 }).notNull().unique(),
  modelId: uuid('model_id')
    .references(() => deviceModels.id, { onDelete: 'restrict' })
    .notNull(),
  status: deviceStatusEnum('status').default('IN_STOCK').notNull(),
  
  // SIM Specific Metadata (also useful for tracking warrantied peripherals)
  carrier: varchar('carrier', { length: 255 }),
  msisdn: varchar('msisdn', { length: 50 }), // SIM phone number (MSISDN)
  activationDate: timestamp('activation_date'),
  planExpiryDate: timestamp('plan_expiry_date'),
  
  // Technical Metadata
  firmwareVersion: varchar('firmware_version', { length: 100 }),
  hardwareRevision: varchar('hardware_revision', { length: 100 }),

  // Relationship: Tracker <-> SIM
  pairedDeviceId: uuid('paired_device_id').references((): any => devices.id, { onDelete: 'set null' }),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // For soft deletes
}, (table) => {
  return {
    modelIdIdx: index('devices_model_id_idx').on(table.modelId),
    statusIdx: index('devices_status_idx').on(table.status),
  }
});

export const customers = pgTable('customers', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }),
  email: varchar('email', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'), // For soft deletes
});

export const dispatches = pgTable('dispatches', {
  id: uuid('id').defaultRandom().primaryKey(),
  deviceId: uuid('device_id')
    .references(() => devices.id, { onDelete: 'set null' }), // Set null if device is purged but history remains
  customerId: uuid('customer_id')
    .references(() => customers.id, { onDelete: 'restrict' })
    .notNull(),
  dispatchDate: timestamp('dispatch_date').notNull(),
  installationDate: timestamp('installation_date'), // Date device was physically installed (may differ from dispatch date)
  dispatchedBy: varchar('dispatched_by', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }),
  subscriptionType: subscriptionTypeEnum('subscription_type'), // B2C or B2B
  signOffPath: text('sign_off_path'), // Added for v0.3 digital sign-off sheets
  notes: text('notes'), // Operational comments / remarks for this dispatch
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    deviceIdIdx: index('dispatches_device_id_idx').on(table.deviceId),
    customerIdIdx: index('dispatches_customer_id_idx').on(table.customerId),
  }
});

export const dispatchItems = pgTable('dispatch_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  dispatchId: uuid('dispatch_id')
    .references(() => dispatches.id, { onDelete: 'cascade' })
    .notNull(),
  deviceId: uuid('device_id')
    .references(() => devices.id, { onDelete: 'restrict' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    dispatchIdIdx: index('dispatch_items_dispatch_id_idx').on(table.dispatchId),
    deviceIdIdx: index('dispatch_items_device_id_idx').on(table.deviceId),
  }
});

export const stockRefills = pgTable('stock_refills', {
  id: uuid('id').defaultRandom().primaryKey(),
  modelId: uuid('model_id')
    .references(() => deviceModels.id, { onDelete: 'restrict' })
    .notNull(),
  quantity: integer('quantity').notNull(),
  receivedDate: timestamp('received_date').notNull(),
  receivedBy: varchar('received_by', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    modelIdIdx: index('stock_refills_model_id_idx').on(table.modelId),
  }
});

export const deviceTesting = pgTable('device_testing', {
  id: uuid('id').defaultRandom().primaryKey(),
  deviceId: uuid('device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  authCode: varchar('auth_code', { length: 255 }),
  handedTo: varchar('handed_to', { length: 255 }).notNull(),
  testDate: timestamp('test_date').notNull(),
  result: testResultEnum('result'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    deviceIdIdx: index('device_testing_device_id_idx').on(table.deviceId),
  }
});

export const deviceDamage = pgTable('device_damage', {
  id: uuid('id').defaultRandom().primaryKey(),
  deviceId: uuid('device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  issueDescription: text('issue_description').notNull(),
  reportedBy: varchar('reported_by', { length: 255 }),
  reportedDate: timestamp('reported_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    deviceIdIdx: index('device_damage_device_id_idx').on(table.deviceId),
  }
});

export const deviceReplacements = pgTable('device_replacements', {
  id: uuid('id').defaultRandom().primaryKey(),
  oldDeviceId: uuid('old_device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  newDeviceId: uuid('new_device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  reason: text('reason').notNull(),
  replacementDate: timestamp('replacement_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    oldDeviceIdIdx: index('device_replacements_old_device_id_idx').on(table.oldDeviceId),
    newDeviceIdIdx: index('device_replacements_new_device_id_idx').on(table.newDeviceId),
  }
});

export const promotions = pgTable('promotions', {
  id: uuid('id').defaultRandom().primaryKey(),
  deviceId: uuid('device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  promotionType: varchar('promotion_type', { length: 255 }),
  promotionDate: timestamp('promotion_date'),
  approvedBy: varchar('approved_by', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    deviceIdIdx: index('promotions_device_id_idx').on(table.deviceId),
  }
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  entityName: varchar('entity_name', { length: 255 }).notNull(),
  entityId: varchar('entity_id', { length: 255 }), // Changed to varchar for polymorphism (UUIDs or Text IDs)
  action: varchar('action', { length: 255 }).notNull(),
  performedBy: varchar('performed_by', { length: 255 }).notNull(),
  performedAt: timestamp('performed_at').defaultNow().notNull(),
}, (table) => {
  return {
    entityNameIdx: index('audit_logs_entity_name_idx').on(table.entityName),
    entityIdIdx: index('audit_logs_entity_id_idx').on(table.entityId),
  }
});

export const deviceRma = pgTable('device_rma', {
  id: uuid('id').defaultRandom().primaryKey(),
  deviceId: uuid('device_id').references(() => devices.id, { onDelete: 'cascade' }).notNull(),
  reason: text('reason').notNull(),
  vendorReference: varchar('vendor_reference', { length: 255 }),
  returnedBy: varchar('returned_by', { length: 255 }).notNull(),
  rmaDate: timestamp('rma_date').notNull(),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  deviceIdIdx: index('device_rma_device_id_idx').on(table.deviceId),
}));

export const deviceRelationships = pgTable('device_relationships', {
  id: uuid('id').defaultRandom().primaryKey(),
  primaryDeviceId: uuid('primary_device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  linkedDeviceId: uuid('linked_device_id')
    .references(() => devices.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => {
  return {
    primaryDeviceIdIdx: index('device_relationships_primary_device_id_idx').on(table.primaryDeviceId),
    linkedDeviceIdIdx: index('device_relationships_linked_device_id_idx').on(table.linkedDeviceId),
    uniqueRelIdx: index('device_relationships_unique_idx').on(table.primaryDeviceId, table.linkedDeviceId),
  }
});
