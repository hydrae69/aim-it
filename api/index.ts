import express from "express";
import { createServer } from "node:http";
import { registerRoutes } from "../server/routes.js";

const app = express();
const httpServer = createServer(app);

app.use(express.json({ limit: "6mb" }));
app.use(express.urlencoded({ extended: false, limit: "6mb" }));

let ready: Promise<void> | null = null;
function ensureReady() {
  if (!ready) {
    ready = registerRoutes(httpServer, app).then(() => {});
  }
  return ready;
}

export default async function handler(req: any, res: any) {
  await ensureReady();
  return app(req, res);
}
