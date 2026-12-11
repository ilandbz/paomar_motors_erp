export interface OptimizedImageResult {
  dataUrl: string;
  originalKb: number;
  optimizedKb: number;
  width: number;
  height: number;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB máximo de entrada
const MAX_DIMENSION_PX = 600;
const WEBP_QUALITY = 0.78;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function optimizeProductImage(file: File): Promise<OptimizedImageResult> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Formato no permitido. Solo se aceptan imágenes JPG, PNG o WebP.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`La imagen pesa ${mb} MB. El máximo permitido es 5 MB.`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo leer el archivo de imagen."));
      el.src = objectUrl;
    });

    let targetW = img.naturalWidth;
    let targetH = img.naturalHeight;
    if (targetW > MAX_DIMENSION_PX || targetH > MAX_DIMENSION_PX) {
      const ratio = Math.min(MAX_DIMENSION_PX / targetW, MAX_DIMENSION_PX / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo inicializar el compresor de imagen.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL("image/webp", WEBP_QUALITY);
    const base64Bytes = Math.round(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);

    return {
      dataUrl,
      originalKb: Math.max(1, Math.round(file.size / 1024)),
      optimizedKb: Math.max(1, Math.round(base64Bytes / 1024)),
      width: targetW,
      height: targetH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
