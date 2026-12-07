// Client-side: shrink a phone photo to a small JPEG before upload, keep orientation.
export type Prepared = { dataUrl: string; width: number; height: number };

export async function prepareImage(file: File, maxSide = 1280, quality = 0.88): Promise<Prepared> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a photo (JPG, PNG or HEIC).");
  let bitmap: ImageBitmap | HTMLImageElement;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await loadImg(file);
  }
  const w0 = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const h0 = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  if (!w0 || !h0) throw new Error("That photo couldn't be read. Try another one.");
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const width = Math.round(w0 * scale);
  const height = Math.round(h0 * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process the photo.");
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, width, height);
  if ("close" in bitmap) bitmap.close();
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), width, height };
}

// For demo samples: one photo in, the full back photo plus a hair close-up crop out.
export async function prepareSample(blob: Blob, box: [number, number, number, number]) {
  const bmp = await createImageBitmap(blob);
  const draw = (sx: number, sy: number, sw: number, sh: number, maxSide: number): Prepared => {
    const s = Math.min(1, maxSide / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * s);
    canvas.height = Math.round(sh * s);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't process the photo.");
    ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.88), width: canvas.width, height: canvas.height };
  };
  const back = draw(0, 0, bmp.width, bmp.height, 1280);
  const [x, y, w, h] = box;
  const closeup = draw(x * bmp.width, y * bmp.height, w * bmp.width, h * bmp.height, 900);
  bmp.close();
  return { back, closeup };
}

function loadImg(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That photo format isn't supported here. Try a JPG or PNG."));
    };
    img.src = url;
  });
}
