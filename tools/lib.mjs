// Shared by the art tools: sharp from the image pipeline (~/Developer/image-creation).
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
export const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, "..");
export const pipeline = process.env.IMAGE_PIPELINE || path.resolve(root, "../image-creation");
export const sharp = createRequire(path.join(pipeline, "package.json"))("sharp");
