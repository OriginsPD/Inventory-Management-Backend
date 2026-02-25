import { db } from "./src/db";
import { users, deviceModels, devices, customers, dispatches, auditLogs } from "./src/db/schema";
import { eq } from "drizzle-orm";

async function runE2ETest() {
    console.log("🚀 Starting Full System E2E Test...");
    const timestamp = Date.now();
    const testEmail = `admin-${timestamp}@example.com`;
    const testPassword = "Password123!";
    const baseUrl = "http://localhost:3000/api";
    let sessionCookie = "";

    try {
        // 1. Auth: Signup
        console.log("1. Signup...");
        const signupRes = await fetch(`${baseUrl}/auth/sign-up/email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: testEmail, password: testPassword, name: "E2E Admin" }),
        });
        if (!signupRes.ok) throw new Error(`Signup failed: ${await signupRes.text()}`);
        console.log("✅ Signup success");

        // 2. Auth: Signin & Get Cookie
        console.log("2. Signin...");
        const signinRes = await fetch(`${baseUrl}/auth/sign-in/email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: testEmail, password: testPassword }),
        });
        sessionCookie = signinRes.headers.get("set-cookie") || "";
        if (!sessionCookie) throw new Error("No session cookie received");
        console.log("✅ Signin success");

        // 3. Create Device Model
        console.log("3. Creating Device Model...");
        const modelRes = await fetch("http://localhost:3000/device-models", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Cookie": sessionCookie },
            body: JSON.stringify({ name: `Test Model ${timestamp}`, brand: "TestBrand", category: "TestCat" }),
        });
        if (!modelRes.ok) throw new Error(`Model creation failed: ${await modelRes.text()}`);
        const model = await modelRes.json();
        console.log(`✅ Model created: ${model.id}`);

        // 4. Create Device
        console.log("4. Creating Device...");
        const deviceRes = await fetch("http://localhost:3000/devices", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Cookie": sessionCookie },
            body: JSON.stringify({ imei: `IMEI-${timestamp}`, serialNumber: `SN-${timestamp}`, modelId: model.id }),
        });
        if (!deviceRes.ok) throw new Error(`Device creation failed: ${await deviceRes.text()}`);
        const device = await deviceRes.json();
        console.log(`✅ Device created: ${device.id}`);

        // 5. Create Customer
        console.log("5. Creating Customer...");
        const customerRes = await fetch("http://localhost:3000/customers", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Cookie": sessionCookie },
            body: JSON.stringify({ name: `Test Customer ${timestamp}`, email: `cust-${timestamp}@example.com`, phone: "123456789" }),
        });
        if (!customerRes.ok) throw new Error(`Customer creation failed: ${await customerRes.text()}`);
        const customer = await customerRes.json();
        console.log(`✅ Customer created: ${customer.id}`);

        // 6. Create Dispatch (THE CRITICAL STEP)
        console.log("6. Creating Dispatch...");
        const dispatchRes = await fetch("http://localhost:3000/dispatches", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Cookie": sessionCookie },
            body: JSON.stringify({
                deviceId: device.id,
                customerId: customer.id,
                location: "Test Warehouse",
                dispatchDate: new Date().toISOString(),
                dispatchedBy: "E2E Admin"
            }),
        });
        if (!dispatchRes.ok) {
            const err = await dispatchRes.text();
            throw new Error(`Dispatch creation failed: ${err}`);
        }
        const dispatch = await dispatchRes.json();
        console.log(`✅ Dispatch created: ${dispatch.id}`);

        // 7. Verify Device Status
        console.log("7. Verifying Device Status Change...");
        const verifyDeviceRes = await fetch(`http://localhost:3000/devices`, {
            headers: { "Cookie": sessionCookie }
        });
        const devicesList = (await verifyDeviceRes.json()) as any[];
        const updatedDevice = devicesList.find((d: any) => d.id === device.id);
        if (updatedDevice.status !== 'DISPATCHED') {
            throw new Error(`Device status should be DISPATCHED, but got ${updatedDevice.status}`);
        }
        console.log("✅ Device status updated correctly");

        console.log("✨ ALL E2E TESTS PASSED SUCCESSFULLY!");

    } catch (error: any) {
        console.error(`❌ E2E TEST FAILED: ${error.message}`);
        process.exit(1);
    } finally {
        console.log("🧹 Cleanup (Partial - DB only)...");
        try {
            await db.delete(auditLogs);
            await db.delete(dispatches);
            await db.delete(devices);
            await db.delete(customers);
            await db.delete(deviceModels);
            console.log("✅ Cleanup complete");
        } catch (e) {
            console.log("⚠️ Cleanup partially failed (likely foreign key constraints on test user)");
        }
    }
}

runE2ETest();
