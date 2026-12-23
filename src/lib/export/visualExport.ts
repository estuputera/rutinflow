import { toPng } from "html-to-image";
import jsPDF from "jspdf";

async function renderNodeToPng(node: HTMLElement): Promise<string> {
  try {
    return await toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      skipAutoScale: true,
    });
  } catch {
    // Fallback jika stylesheet font eksternal terblokir CORS / offline APK
    return await toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
      skipAutoScale: true,
      skipFonts: true,
    });
  }
}

export async function exportSheetAsPng(
  node: HTMLElement,
  filename: string
): Promise<void> {
  const dataUrl = await renderNodeToPng(node);
  const link = document.createElement("a");
  link.download = filename.endsWith(".png") ? filename : `${filename}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportSheetAsPdf(
  node: HTMLElement,
  filename: string
): Promise<void> {
  const dataUrl = await renderNodeToPng(node);

  const rect = node.getBoundingClientRect();
  const widthMm = 297; // A3/A4 high-res width
  const heightMm = Math.max(
    100,
    Math.round((rect.height / Math.max(1, rect.width)) * widthMm)
  );

  const pdf = new jsPDF({
    orientation: widthMm >= heightMm ? "landscape" : "portrait",
    unit: "mm",
    format: [widthMm, heightMm],
  });

  pdf.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm, undefined, "FAST");
  pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
