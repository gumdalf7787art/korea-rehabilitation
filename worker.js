import nextWorker from "./.open-next/worker.js";
import { syncBarobill } from "./lib/barobill-sync.js";

export * from "./.open-next/worker.js";

export default {
  ...nextWorker,
  async scheduled(_controller, env) {
    await syncBarobill(env);
  },
};
