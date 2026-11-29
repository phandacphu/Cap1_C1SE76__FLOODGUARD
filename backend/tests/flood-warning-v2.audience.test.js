const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { createTestDb } = require("./helpers/warning-v2-test-db");
const { createFloodWarningV2Service } = require("../src/services/flood-warning-v2.service");
const { createWarningDeviceService } = require("../src/services/warning-v2-device.service");
const { createWarningV2EventWorker, deliveryId } = require("../src/services/warning-v2-event-worker.service");
const { createWarningV2PushSender, targetId } = require("../src/services/warning-v2-push-sender.service");
const { pushConfiguration } = require("../src/services/warning-v2-push-policy");
const c = require("../src/services/flood-warning-v2-contract");
const h = require("./helpers/warning-v2-geography");

async function setup() {
  const e = createTestDb(), zonesService = { load: async () => h.zones() };
  const api = createFloodWarningV2Service({ db: e.db, zonesService });
  const devices = createWarningDeviceService({ db: e.db, zonesService });
  const worker = createWarningV2EventWorker({ db: e.db, zonesService });
  const alert = (await api.create("admin", randomUUID(), { title: "TEST ONLY", content: "TEST ONLY" })).floodAlert;
  const calls = [];
  const sender = (allows = () => true) => createWarningV2PushSender({ db: e.db, zonesService, allows,
    provider: { async send(message) { calls.push(message); return "projects/TEST/messages/TEST"; } } });
  async function bind(actor, identity = { installationId: randomUUID(), secret: randomBytes(32).toString("base64url") }) {
    const previous = (await devices.installation(actor, identity.installationId, identity.secret)).installation;
    const result = await devices.register(actor, identity.installationId, identity.secret, { platform: "android",
      registrationId: randomUUID(), notificationPermission: "granted", fcmToken: `TEST_${identity.installationId}`,
      expectedBindingId: previous.bindingId, expectedRevision: previous.revision });
    return { ...identity, ...result.device };
  }
  const general = () => worker.processGeneralEvent(c.hash([alert.id, "general"]));
  return { ...e, api, devices, worker, alert, calls, sender, bind, general };
}

test("live audience fans out to every eligible Resident and Rescue device, excluding Admin/inactive", async () => {
  const e = await setup(), bindings = [];
  e.put("users/inactive-rescue", { role: "rescue", isActive: false });
  const config = pushConfiguration({ FLOOD_WARNING_V2_PUSH_ENABLED: "true", FLOOD_WARNING_V2_PUSH_MODE: "live" });
  for (const actor of ["resident", "rescue"]) {
    for (let n = 0; n < 2; n++) bindings.push({ actor, binding: await e.bind(actor) });
  }
  await assert.rejects(e.bind("admin"), { code: "ROLE_FORBIDDEN" });
  await assert.rejects(e.bind("inactive-rescue"), { code: "ACCOUNT_INACTIVE" });
  await e.general();
  const ids = ["resident", "rescue"].map(actor => deliveryId(actor, e.alert.id, "general"));
  await e.sender(config.allows).tick({ eventIds: ids });
  assert.equal(e.calls.length, 4);
  assert.equal(new Set(e.calls.map(call => call.data.installationId)).size, 4);
  for (const { binding } of bindings) assert.ok(e.calls.some(call => call.data.installationId === binding.installationId));
  await e.sender(config.allows).tick({ eventIds: ids }); assert.equal(e.calls.length, 4);
});

test("test audience remains restricted; Rescue GPS APIs and administrative writes stay forbidden", async () => {
  const e = await setup(), rescue = await e.bind("rescue"); await e.bind("resident"); await e.general();
  const config = pushConfiguration({ FLOOD_WARNING_V2_PUSH_ENABLED: "true", FLOOD_WARNING_V2_PUSH_MODE: "test", FLOOD_WARNING_V2_TEST_RECIPIENT_IDS: "resident" });
  const ids = ["resident", "rescue"].map(actor => deliveryId(actor, e.alert.id, "general"));
  await e.sender(config.allows).tick({ eventIds: ids });
  assert.equal(e.calls.length, 1); assert.notEqual(e.calls[0].data.installationId, rescue.installationId);
  await assert.rejects(e.devices.upload("rescue", rescue, { sequence: 1, availability: "available", reason: null,
    capturedAt: new Date(Date.now() - 1000).toISOString(), location: { latitude: 0, longitude: 0 }, accuracyM: 20 }), { code: "ROLE_FORBIDDEN" });
  await assert.rejects(e.devices.evaluation("rescue", rescue), { code: "ROLE_FORBIDDEN" });
  await assert.rejects(e.api.create("rescue", randomUUID(), { title: "TEST", content: "TEST" }), { code: "ROLE_FORBIDDEN" });
  await e.sender().tick({ eventIds: ids }); assert.equal(e.calls.length, 2);
});

test("switching an installation from Resident to Rescue invalidates the old target and preserves new delivery", async () => {
  const e = await setup(), first = await e.bind("resident"); await e.general();
  const oldJob = deliveryId("resident", e.alert.id, "general"), currentJob = deliveryId("rescue", e.alert.id, "general");
  const sender = e.sender(); await sender.prepareJob(oldJob);
  await e.devices.unregister("resident", first.installationId, first);
  const second = await e.bind("rescue", first);
  assert.notEqual(second.bindingId, first.bindingId);
  await sender.dispatch(targetId(oldJob, first.installationId, first.bindingId)); assert.equal(e.calls.length, 0);
  await sender.tick({ eventIds: [currentJob] }); assert.equal(e.calls.length, 1);
  assert.equal(e.calls[0].data.bindingId, second.bindingId);
  await assert.rejects(e.devices.unregister("resident", first.installationId, first), { code: "DEVICE_BINDING_CHANGED" });
  e.put("users/rescue", { role: "admin", isActive: true });
  await assert.rejects(e.devices.installation("rescue", second.installationId, second.secret), { code: "ROLE_FORBIDDEN" });
});
