import { DeviceTestingRepository } from './deviceTesting.repository';
import { DevicesRepository } from '../devices/devices.repository';
import { StartDeviceTestDto, CompleteDeviceTestDto } from './deviceTesting.validator';
import { db } from '../../db';
import { deviceStatusEnum } from '../../db/schema';
import { AuditService } from '../audit/audit.service';

export class DeviceTestingService {
  private deviceTestingRepository: DeviceTestingRepository;
  private devicesRepository: DevicesRepository;
  private auditService: AuditService;

  constructor(
    deviceTestingRepository: DeviceTestingRepository,
    devicesRepository: DevicesRepository,
    auditService: AuditService
  ) {
    this.deviceTestingRepository = deviceTestingRepository;
    this.devicesRepository = devicesRepository;
    this.auditService = auditService;
  }

  async startTest(data: StartDeviceTestDto) {
    const { deviceId, handedTo, authCode } = data;

    return await db.transaction(async (tx) => {
      const device = await this.devicesRepository.findById(deviceId);
      if (!device) {
        throw new Error(`Device with ID ${deviceId} not found.`);
      }
      if (device.status !== 'IN_STOCK' && device.status !== 'DISPATCHED') {
        throw new Error(`Device with ID ${deviceId} is not eligible for testing. Current status: ${device.status}`);
      }

      const newTestRecord = await this.deviceTestingRepository.create({
        deviceId,
        handedTo,
        authCode,
        testDate: new Date(),
      });

      await this.devicesRepository.update(deviceId, { status: 'TESTING' });

      // Audit Log
      await this.auditService.log({
        entityName: 'device_testing',
        entityId: newTestRecord.id,
        action: 'START_TEST',
        performedBy: handedTo,
      });

      return newTestRecord;
    });
  }

  async completeTest(data: CompleteDeviceTestDto) {
    const { testId, result, notes } = data;

    return await db.transaction(async (tx) => {
      const testRecord = await this.deviceTestingRepository.findById(testId);
      if (!testRecord) {
        throw new Error(`Device test record with ID ${testId} not found.`);
      }
      if (testRecord.result) {
        throw new Error(`Device test record with ID ${testId} already has a result.`);
      }

      const device = await this.devicesRepository.findById(testRecord.deviceId);
      if (!device) {
        throw new Error(`Associated device with ID ${testRecord.deviceId} not found.`);
      }

      const originalStatus = device.status;
      const updatedTestRecord = await this.deviceTestingRepository.update(testId, { result, notes });

      let newDeviceStatus: deviceStatusEnum;
      if (result === 'PASS') {
        newDeviceStatus = originalStatus === 'DISPATCHED' ? 'DISPATCHED' : 'IN_STOCK';
      } else {
        newDeviceStatus = 'DAMAGED';
      }
      await this.devicesRepository.update(testRecord.deviceId, { status: newDeviceStatus });

      // Audit Log
      await this.auditService.log({
        entityName: 'device_testing',
        entityId: testId,
        action: `COMPLETE_TEST_${result}`,
        performedBy: testRecord.handedTo,
      });

      return updatedTestRecord;
    });
  }

  async findAll() {
    return this.deviceTestingRepository.findAll();
  }

  async findById(id: string) {
    return this.deviceTestingRepository.findById(id);
  }
}
