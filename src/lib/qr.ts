import "server-only";
import QRCode from "qrcode";

/** QR code as an SVG string (dark modules on white), for UPI payment links. */
export function qrSvg(text: string) {
  return QRCode.toString(text, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#0A1220", light: "#FFFFFF" } });
}
