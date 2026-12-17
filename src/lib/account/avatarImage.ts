/** A profile photo is stored as one size: a 512 square JPEG. Big enough for
 * the 64 avatar on a 3x screen and far past the 36 in People, small enough
 * (tens of kilobytes) that the avatars bucket's 2 MB cap never bites. JPEG
 * rather than WebP because Safari's canvas cannot encode WebP. */
export const AVATAR_EDGE_PX = 512;

/** The cropped square (a data URL from ImageCropper) as the stored JPEG.
 * A transparent PNG gets a white ground: JPEG has no alpha, and black
 * would show through instead. */
export function avatarBlob(croppedDataUrl: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_EDGE_PX;
      canvas.height = AVATAR_EDGE_PX;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No canvas"));
        return;
      }
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, AVATAR_EDGE_PX, AVATAR_EDGE_PX);
      ctx.drawImage(img, 0, 0, AVATAR_EDGE_PX, AVATAR_EDGE_PX);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the photo"))),
        "image/jpeg",
        0.9,
      );
    };
    img.onerror = () => reject(new Error("Could not read the cropped photo"));
    img.src = croppedDataUrl;
  });
}
