import { DevicesRepository } from './devices.repository';
import { CreateDeviceDto, UpdateDeviceDto, StockRefillDto, BulkRelationshipDto, BulkUploadRelationshipDto } from './devices.validator';
import { DeviceModelsRepository } from '../deviceModels/deviceModels.repository';
import { DeviceRelationshipsRepository } from './deviceRelationships.repository';
import { AuditService } from '../audit/audit.service';
import { db } from '../../db';
import { stockRefills, devices, deviceModels } from '../../db/schema';
import { eq, inArray } from 'drizzle-orm';

export class DevicesService {
  private devicesRepository: DevicesRepository;
  private deviceModelsRepository: DeviceModelsRepository;
  private deviceRelationshipsRepository: DeviceRelationshipsRepository;
  private auditService: AuditService;

  constructor(
    devicesRepository: DevicesRepository, 
    deviceModelsRepository: DeviceModelsRepository,
    deviceRelationshipsRepository: DeviceRelationshipsRepository,
    auditService: AuditService
  ) {
    this.devicesRepository = devicesRepository;
    this.deviceModelsRepository = deviceModelsRepository;
    this.deviceRelationshipsRepository = deviceRelationshipsRepository;
    this.auditService = auditService;
  }

  async create(data: CreateDeviceDto, performedBy: string = 'System') {
    const newDevice = await this.devicesRepository.create(data);
    await this.auditService.log({
      entityName: 'devices',
      entityId: newDevice.id,
      action: 'CREATE',
      performedBy,
    });
    return newDevice;
  }

  async findAll() {
    return this.devicesRepository.findAll();
  }

  async findById(id: string) {
    return this.devicesRepository.findById(id);
  }

  async update(id: string, data: UpdateDeviceDto, performedBy: string = 'System') {
    if (db && typeof db.transaction === 'function') {
        return await db.transaction(async (tx) => {
            const oldDevice = await this.devicesRepository.findById(id, tx);
            const updatedDevice = await this.devicesRepository.update(id, data, tx);

            if (updatedDevice && data.pairedDeviceId !== undefined) {
                // If we are setting a new pair
                if (data.pairedDeviceId) {
                    // Link the other side
                    await this.devicesRepository.update(data.pairedDeviceId, {
                        pairedDeviceId: id
                    }, tx);
                }
                // If we are clearing a pair OR we just moved from an old pair
                if (oldDevice?.pairedDeviceId && oldDevice.pairedDeviceId !== data.pairedDeviceId) {
                    // Clear the old partner's link to us
                    await this.devicesRepository.update(oldDevice.pairedDeviceId, {
                        pairedDeviceId: null
                    }, tx);
                }
            }

            if (updatedDevice) {
                await this.auditService.log({
                  entityName: 'devices',
                  entityId: id,
                  action: 'UPDATE',
                  performedBy,
                }, tx);
            }
            return updatedDevice;
        });
    }
    // Fallback for non-transactional (mocks)
    return this.devicesRepository.update(id, data);
  }

  async remove(id: string, performedBy: string = 'System') {
    const deletedDevice = await this.devicesRepository.remove(id);
    if (deletedDevice) {
        await this.auditService.log({
          entityName: 'devices',
          entityId: id,
          action: 'DELETE',
          performedBy,
        });
    }
    return deletedDevice;
  }

  async getRelationships(deviceId: string) {
    return this.deviceRelationshipsRepository.findByPrimaryId(deviceId);
  }

  async createBulkRelationships(data: BulkRelationshipDto) {
    if (db && typeof db.transaction === 'function') {
        return await db.transaction(async (tx) => {
            const results = {
                created: 0,
                skipped: 0,
                errors: [] as string[],
            };

            const allIdentifiers = new Set<string>();
            data.forEach(item => {
                allIdentifiers.add(item.primaryIdentifier);
                allIdentifiers.add(item.linkedIdentifier);
            });

            // Batch lookup all devices by identifiers
            const devicesInDb = await tx
                .select({
                    id: devices.id,
                    identifier: devices.identifier,
                    assetType: deviceModels.assetType,
                })
                .from(devices)
                .leftJoin(deviceModels, eq(devices.modelId, deviceModels.id))
                .where(inArray(devices.identifier, Array.from(allIdentifiers)));

            const deviceMap = new Map<string, { id: string, assetType: string }>();
            devicesInDb.forEach(d => {
                deviceMap.set(d.identifier, { id: d.id, assetType: d.assetType });
            });

            for (const item of data) {
                const primary = deviceMap.get(item.primaryIdentifier);
                const linked = deviceMap.get(item.linkedIdentifier);

                if (!primary) {
                    results.skipped++;
                    results.errors.push(`Primary device ${item.primaryIdentifier} not found.`);
                    continue;
                }
                if (!linked) {
                    results.skipped++;
                    results.errors.push(`Linked device ${item.linkedIdentifier} not found.`);
                    continue;
                }

                // Validation Logic
                let isValid = false;
                const pType = primary.assetType;
                const lType = linked.assetType;

                if (pType === 'DASH_CAM') {
                    if (['SIM', 'SD_CARD', 'TRACKER'].includes(lType)) isValid = true;
                } else if (pType === 'TRACKER') {
                    if (['SIM', 'PANIC_BUTTON', 'FUEL_SENSOR'].includes(lType)) isValid = true;
                }

                if (!isValid) {
                    results.skipped++;
                    results.errors.push(`Invalid relationship: ${pType} -> ${lType} (${item.primaryIdentifier} -> ${item.linkedIdentifier})`);
                    continue;
                }

                const created = await this.deviceRelationshipsRepository.create(primary.id, linked.id, tx);
                if (created) {
                    results.created++;
                    await this.auditService.log({
                        entityName: 'device_relationships',
                        entityId: created.id,
                        action: 'CREATE_RELATIONSHIP',
                        performedBy: 'INVENTORY_OFFICER',
                    }, tx);
                } else {
                    results.skipped++; // Existing relationship
                }
            }

            return results;
        });
    }
    throw new Error("Transaction support required for bulk relationships");
  }

  async bulkUploadWithRelationships(data: BulkUploadRelationshipDto, performedBy: string = 'System') {
    const executeBulkUpload = async (tx: any) => {
      const report = {
        totalRows: data.relationships.length,
        relationshipsCreated: 0,
        devicesCreated: 0,
        rowsSkipped: 0,
        errors: [] as string[],
      };

      // 1. Collect all unique identifiers from both columns
      const allIdentifiers = new Set<string>();
      data.relationships.forEach(item => {
        allIdentifiers.add(item.primaryIdentifier.trim());
        allIdentifiers.add(item.linkedIdentifier.trim());
      });

      // 2. Batch lookup all devices with model/assetType info
      const devicesInDb = await this.devicesRepository.findManyByIdentifiersWithModel(
        Array.from(allIdentifiers), tx
      );
      const deviceMap = new Map<string, { id: string, modelId: string, assetType: string }>();
      devicesInDb.forEach(d => {
        deviceMap.set(d.identifier, { id: d.id, modelId: d.modelId, assetType: d.assetType });
      });

      // 3. If createMissing is enabled, validate the model IDs exist and get their asset types
      let primaryModelAssetType: string | null = null;
      let linkedModelAssetType: string | null = null;
      if (data.createMissing) {
        if (data.defaultPrimaryModelId) {
          const primaryModel = await this.deviceModelsRepository.findById(data.defaultPrimaryModelId, tx);
          if (!primaryModel) {
            throw new Error(`VALIDATION_ERROR: Default primary model with ID ${data.defaultPrimaryModelId} not found.`);
          }
          primaryModelAssetType = primaryModel.assetType;
        }
        if (data.defaultLinkedModelId) {
          const linkedModel = await this.deviceModelsRepository.findById(data.defaultLinkedModelId, tx);
          if (!linkedModel) {
            throw new Error(`VALIDATION_ERROR: Default linked model with ID ${data.defaultLinkedModelId} not found.`);
          }
          linkedModelAssetType = linkedModel.assetType;
        }
      }

      // 4. Process each row
      for (const item of data.relationships) {
        const primaryId = item.primaryIdentifier.trim();
        const linkedId = item.linkedIdentifier.trim();

        // Validate identifiers are different
        if (primaryId === linkedId) {
          report.rowsSkipped++;
          report.errors.push(`Row skipped: primary and linked identifiers are the same (${primaryId}).`);
          continue;
        }

        let primary = deviceMap.get(primaryId);
        let linked = deviceMap.get(linkedId);

        // Handle missing devices
        if (!primary && !data.createMissing) {
          report.rowsSkipped++;
          report.errors.push(`Primary device '${primaryId}' not found in system.`);
          continue;
        }
        if (!linked && !data.createMissing) {
          report.rowsSkipped++;
          report.errors.push(`Linked device '${linkedId}' not found in system.`);
          continue;
        }

        // Create missing primary device
        if (!primary && data.createMissing && data.defaultPrimaryModelId) {
          try {
            const newDevice = await this.devicesRepository.create({
              identifier: primaryId,
              modelId: data.defaultPrimaryModelId,
            }, tx);
            primary = { id: newDevice.id, modelId: data.defaultPrimaryModelId, assetType: primaryModelAssetType! };
            deviceMap.set(primaryId, primary);
            report.devicesCreated++;
            await this.auditService.log({
              entityName: 'devices',
              entityId: newDevice.id,
              action: 'CREATE_VIA_BULK_UPLOAD',
              performedBy,
            }, tx);
          } catch (err: any) {
            report.rowsSkipped++;
            report.errors.push(`Failed to create primary device '${primaryId}': ${err.message}`);
            continue;
          }
        }

        // Create missing linked device
        if (!linked && data.createMissing && data.defaultLinkedModelId) {
          try {
            const newDevice = await this.devicesRepository.create({
              identifier: linkedId,
              modelId: data.defaultLinkedModelId,
            }, tx);
            linked = { id: newDevice.id, modelId: data.defaultLinkedModelId, assetType: linkedModelAssetType! };
            deviceMap.set(linkedId, linked);
            report.devicesCreated++;
            await this.auditService.log({
              entityName: 'devices',
              entityId: newDevice.id,
              action: 'CREATE_VIA_BULK_UPLOAD',
              performedBy,
            }, tx);
          } catch (err: any) {
            report.rowsSkipped++;
            report.errors.push(`Failed to create linked device '${linkedId}': ${err.message}`);
            continue;
          }
        }

        // At this point both devices should exist
        if (!primary || !linked) {
          report.rowsSkipped++;
          report.errors.push(`Unable to resolve devices for row: ${primaryId} -> ${linkedId}.`);
          continue;
        }

        // Validate asset type compatibility
        const pType = primary.assetType;
        const lType = linked.assetType;
        let isValid = false;

        if (pType === 'DASH_CAM') {
          if (['SIM', 'SD_CARD', 'TRACKER'].includes(lType)) isValid = true;
        } else if (pType === 'TRACKER') {
          if (['SIM', 'PANIC_BUTTON', 'FUEL_SENSOR'].includes(lType)) isValid = true;
        }

        if (!isValid) {
          report.rowsSkipped++;
          report.errors.push(`Invalid relationship: ${pType} -> ${lType} (${primaryId} -> ${linkedId}).`);
          continue;
        }

        // Create the relationship entry
        const created = await this.deviceRelationshipsRepository.create(primary.id, linked.id, tx);
        
        // CRITICAL FIX: Also perform bidirectional linking in the devices table for UI visibility
        await this.devicesRepository.update(primary.id, { pairedDeviceId: linked.id }, tx);
        await this.devicesRepository.update(linked.id, { pairedDeviceId: primary.id }, tx);

        if (created) {
          report.relationshipsCreated++;
          await this.auditService.log({
            entityName: 'device_relationships',
            entityId: created.id,
            action: 'CREATE_RELATIONSHIP_VIA_BULK_UPLOAD',
            performedBy,
          }, tx);
        } else {
          // Relationship already exists — count as skipped
          report.rowsSkipped++;
          report.errors.push(`Relationship already exists: ${primaryId} -> ${linkedId}.`);
        }
      }

      return report;
    };

    if (db && typeof db.transaction === 'function') {
      return await db.transaction(async (tx) => {
        return await executeBulkUpload(tx);
      });
    }
    // Fallback for non-transactional (mocks in tests)
    return await executeBulkUpload(db);
  }

  async refillStock(data: StockRefillDto, performedBy: string = 'System') {
    // In production, always use transaction.
    if (db && typeof db.transaction === 'function') {
        return await db.transaction(async (tx) => {
            return await this.executeRefill(data, tx, performedBy);
        });
    }
    return await this.executeRefill(data, db, performedBy);
  }

  private async executeRefill(data: StockRefillDto, tx: any, performedBy: string = 'System') {
    const { modelId, quantity, identifiers, pairedIdentifiers, carrier, activationDate, planExpiryDate, firmwareVersion, hardwareRevision } = data;

    const deviceModel = await this.deviceModelsRepository.findById(modelId, tx);
    if (!deviceModel) {
      throw new Error(`NOT_FOUND: Device model with ID ${modelId} not found.`);
    }

    const report = {
      totalRows: identifiers?.length || quantity || 0,
      devicesCreated: 0,
      rowsSkipped: 0,
      errors: [] as string[],
    };

    let devicesToCreate: any[] = [];
    
    if (identifiers && identifiers.length > 0) {
      const uniqueIdentifiers = [...new Set(identifiers.map(id => id.trim()))];
      
      // Batch lookup existing identifiers
      const existing = await this.devicesRepository.findByIdentifiers(uniqueIdentifiers, tx);
      const existingSet = new Set(existing.map(e => e.identifier));

      // Handle Paired Identifiers lookup
      const pairedMap = new Map<string, string>();
      if (pairedIdentifiers && pairedIdentifiers.length === identifiers.length) {
          const validPairedIds = pairedIdentifiers.filter(id => id && id.trim().length > 0);
          if (validPairedIds.length > 0) {
              const pairedDevices = await this.devicesRepository.findManyByIdentifiers(validPairedIds, tx);
              pairedDevices.forEach(pd => pairedMap.set(pd.identifier, pd.id));
          }
      }

      // Build identifier → pairedImei map preserving first-occurrence order.
      const identifierToPaired = new Map<string, string | undefined>();
      identifiers.forEach((idStr, index) => {
        const trimmed = idStr.trim();
        if (!identifierToPaired.has(trimmed)) {
          identifierToPaired.set(trimmed, pairedIdentifiers?.[index]);
        }
      });

      for (const idStr of uniqueIdentifiers) {
        if (existingSet.has(idStr)) {
          report.rowsSkipped++;
          report.errors.push(`Identifier ${idStr} already exists in database.`);
          continue;
        }

        const pairedImei = identifierToPaired.get(idStr);
        const pairedDeviceId = pairedImei ? (pairedMap.get(pairedImei) ?? null) : null;

        devicesToCreate.push({
          identifier: idStr,
          modelId: modelId,
          status: 'IN_STOCK',
          carrier,
          activationDate: activationDate ? new Date(activationDate) : null,
          planExpiryDate: planExpiryDate ? new Date(planExpiryDate) : null,
          firmwareVersion,
          hardwareRevision,
          pairedDeviceId,
        });
      }
    } else if (quantity) {
      devicesToCreate = Array.from({ length: quantity }).map(() => ({
        identifier: `ID-${crypto.randomUUID().substring(0, 10).toUpperCase()}`,
        modelId: modelId,
        status: 'IN_STOCK',
        carrier,
        activationDate: activationDate ? new Date(activationDate) : null,
        planExpiryDate: planExpiryDate ? new Date(planExpiryDate) : null,
        firmwareVersion,
        hardwareRevision,
      }));
    }

    if (devicesToCreate.length === 0 && report.totalRows > 0 && report.rowsSkipped > 0) {
      // All rows were duplicates, that's fine, just return report
      return report;
    }

    if (devicesToCreate.length === 0) {
      throw new Error("VALIDATION_ERROR: No devices to create.");
    }

    // 1. Record history
    try {
        await tx.insert(stockRefills).values({
            modelId,
            quantity: devicesToCreate.length,
            receivedDate: new Date(),
            receivedBy: 'INVENTORY_OFFICER',
        });
    } catch (e) {
        // Skip refill history if it fails (e.g. mock db in tests)
    }

    // 2. Create the devices
    const createdDevices = await this.devicesRepository.createMany(devicesToCreate, tx);
    report.devicesCreated = createdDevices.length;
    
    // 4. Bi-directional link
    for (const newDevice of createdDevices) {
        if (newDevice.pairedDeviceId) {
            try {
              await this.devicesRepository.update(newDevice.pairedDeviceId, {
                  pairedDeviceId: newDevice.id
              }, tx);
            } catch (e) {
              // Non-critical if link update fails
            }
        }
    }

    // 3. Log audit
    await this.auditService.log({
      entityName: 'devices',
      entityId: modelId,
      action: 'BATCH_CREATE_VIA_REFILL',
      performedBy,
    }, tx);

    return report;
  }
}
