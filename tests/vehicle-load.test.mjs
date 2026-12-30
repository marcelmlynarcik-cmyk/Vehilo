import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const mocks = {
  "@/lib/data/garage": "export const loadGarageData = async () => globalThis.fixtureGarage",
  "@/lib/supabase/server": "export const getSupabaseServerClient = async () => globalThis.fixtureClient",
  "@/lib/supabase/config": "export const hasSupabaseConfig = () => true",
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === "@/lib/calculations/garage-view")
      return { shortCircuit: true, url: new URL("../src/lib/calculations/garage-view.ts", import.meta.url).href };
    if (Object.hasOwn(mocks, name)) return { shortCircuit: true, url: "data:text/javascript," + mocks[name] };
    return next(name, context);
  },
});
const { loadVehicleDetailData, loadVehicleListData, loadVehicleFormContext } =
  await import("../src/lib/data/vehicles.ts");
hooks.deregister();

test("vehicle snapshot keeps histories separate and falls back on missing or capped data", async () => {
  const data = { vehicles: [{ id: "a" }, { id: "b" }], profile: { id: "owner" },
    expenses: [{vehicle_id: "a"}, {vehicle_id: "b"}], energyEntries: [],
    serviceEntries: [], reminders: [], documents: [] };
  globalThis.fixtureGarage = { data, completeHistory: true };
  let auth = 0;
  globalThis.fixtureClient = { auth: { getUser: async () => {
    auth++;
    return { data: { user: null } };
  } } };
  assert.deepEqual((await loadVehicleDetailData("b")).data.expenses, [{vehicle_id:"b"}]);
  assert.equal((await loadVehicleFormContext("a")).vehicle.id, "a");
  assert.equal(auth, 0);
  assert.equal(await loadVehicleDetailData("unknown"), null);
  globalThis.fixtureGarage.completeHistory = false;
  assert.equal(await loadVehicleDetailData("b"), null);
  assert.equal(auth, 2);
});

test("photo signing batches unique paths and matches unordered results by path", async () => {
  const urls = ["owner/a", "owner/b", "owner/a", "https://example.invalid/car", null, "missing"];
  globalThis.fixtureGarage = { data: { vehicles: urls.map(photo_url => ({photo_url})) } };
  let calls = 0;
  globalThis.fixtureClient = { storage: { from: () => ({
    async createSignedUrls(paths) {
      calls++;
      assert.deepEqual(paths, ["owner/a", "owner/b", "missing"]);
      return { data: [{path:"owner/b",signedUrl:"B"}, {path:"owner/a",signedUrl:"A"}] };
    },
  }) } };
  const list = await loadVehicleListData();
  assert.equal(calls, 1);
  assert.deepEqual(list.vehicles.map(v => v.photo_url), ["A","B","A",urls[3],null,null]);
});
