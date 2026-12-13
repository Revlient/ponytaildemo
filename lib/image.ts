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
  const out = drawScaled(bitmap as CanvasImageSource, w0, h0, maxSide, quality);
  if ("close" in bitmap) bitmap.close();
  return out;
}

// A frame from the live camera.
export function captureVideo(video: HTMLVideoElement, maxSide = 1280, quality = 0.9): Prepared {
  return drawScaled(video, video.videoWidth, video.videoHeight, maxSide, quality);
}

function drawScaled(src: CanvasImageSource, w0: number, h0: number, maxSide: number, quality: number): Prepared {
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const width = Math.round(w0 * scale);
  const height = Math.round(h0 * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process the photo.");
  ctx.drawImage(src, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), width, height };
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
