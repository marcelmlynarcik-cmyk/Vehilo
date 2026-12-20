import sharp from "sharp";
import { imageTypes, maxUpload } from "./feedback";

export async function feedbackImage(file: File) {
  if (!file.size || file.size > maxUpload || !imageTypes.includes(file.type)) return null;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 });
    const { format, pages } = await source.metadata();
    if (file.type !== "image/" + format || (pages ?? 1) > 1) return null;
    // Decode and re-encode without EXIF, location, original filename or extra bytes.
    const preview = source.rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true });
    const data = await preview.webp({ quality: 82 }).toBuffer();
    if (data.length <= 450_000) return data.toString("base64");
    const smaller = await preview.resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 70 }).toBuffer();
    return smaller.length <= 450_000 ? smaller.toString("base64") : null;
  } catch {
    return null;
  }
}
