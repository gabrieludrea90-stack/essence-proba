// Shrinks a phone photo (receipt, cookbook page) before it goes to the assistant.
export async function toJpegBase64(file: File): Promise<{ data: string; type: string }> {
  // Phone photos are large; 1600 px keeps a receipt legible and the upload quick.
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return { data: c.toDataURL("image/jpeg", 0.85).split(",")[1], type: "image/jpeg" };
}

