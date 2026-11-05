import { Hono } from "hono";
import { authRequired } from "../middleware/auth.js";
import { uploadTelegraphMedia } from "../services/telegraphStorage.js";

const mediaApp = new Hono();

// POST /media/upload
// Images are validated and stored by Telegraph Cloud. The browser never
// receives a Telegraph API key and cannot choose the storage project/bucket.
mediaApp.post("/upload", authRequired, async (c) => {
  const userId = c.get("userId");
  let body;

  try {
    body = await c.req.parseBody();
  } catch {
    return c.json({ error: "invalid_upload_request" }, 400);
  }

  const file = body?.file;
  if (!file) return c.json({ error: "no_file" }, 400);

  try {
    const media = await uploadTelegraphMedia(c.env, file, `posts/${userId}/media`);
    return c.json({ media }, 201);
  } catch (error) {
    const code = error?.code || "media_upload_failed";
    const status = Number.isInteger(error?.status) ? error.status : 502;
    return c.json({ error: code }, status);
  }
});

export default mediaApp;
