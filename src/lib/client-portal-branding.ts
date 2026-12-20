const PNG_DATA = /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const PREFIX_LENGTH = 'data:image/png;base64,'.length;
export const MAX_PORTAL_LOGO_BYTES = 120000;
export type PortalBranding = { logo_data: string | null; primary_color: string; accent_color: string };

export function validPortalColour(value: unknown): value is string {
  return typeof value === "string" && value.length === 7 && HEX_COLOR.test(value);
}

export function validPortalLogo(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_PORTAL_LOGO_BYTES + PREFIX_LENGTH &&
    (value.length - PREFIX_LENGTH) % 4 === 0 && PNG_DATA.test(value);
}

export function resolvePortalBranding(value: unknown): PortalBranding | null {
  if (!value || typeof value !== "object") return null;
  const { logo_data, primary_color, accent_color } = value as Partial<PortalBranding>;
  if (!validPortalColour(primary_color) || !validPortalColour(accent_color)) return null;
  return { primary_color, accent_color, logo_data: validPortalLogo(logo_data) ? logo_data : null };
}

/** Re-encode locally into a small PNG. Public portal users never load external
 * hosts or the uploaded file's original bytes/metadata. */
export async function preparePortalLogo(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5_000_000) {
    throw new Error("Choose a PNG, JPEG or WebP image no larger than 5 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!width || !height || width * height > 20_000_000) {
      throw new Error("Choose an image under 20 megapixels.");
    }
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not process the image.");
    for (const bound of [256, 192, 128, 96]) {
      const ratio = Math.min(1, bound / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/png");
      if (validPortalLogo(data)) return data;
    }
    throw new Error("The logo is too detailed to fit. Choose a simpler image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
