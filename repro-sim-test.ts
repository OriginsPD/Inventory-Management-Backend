import { db } from './src/db';
import { devices } from './src/db/schema';

async function testSimCreation() {
  const simModelId = '7b7d3bd3-ae5d-45b3-a546-b2ef12851ca5';
  const testIdentifier = 'TEST-SIM-' + Math.random().toString(36).substring(7).toUpperCase();

  console.log(`Attempting to create SIM device with identifier: ${testIdentifier}`);

  try {
    const result = await db.insert(devices).values({
      identifier: testIdentifier,
      modelId: simModelId,
      status: 'IN_STOCK',
      carrier: 'Digicel',
      activationDate: new Date(),
      planExpiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
    }).returning();

    console.log('Success!', result);
  } catch (error) {
    console.error('FAILED to create SIM device:');
    console.error(error);
  } finally {
    process.exit();
  }
}

testSimCreation();
