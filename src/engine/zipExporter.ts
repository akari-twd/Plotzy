import JSZip from 'jszip';
import type { ApkProjectConfig, GeneratedFile } from '../types/apkConfig';
import { generateAndroidProject } from './androidGenerator';

export async function downloadAndroidProjectZip(
  config: ApkProjectConfig,
  iconAssetUrl?: string
): Promise<{ filename: string; fileCount: number; sizeKb: number }> {
  const files: GeneratedFile[] = generateAndroidProject(config);
  const zip = new JSZip();
  const rootSlug = `${config.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'reelfren'}-android-apk`;
  const folder = zip.folder(rootSlug);

  if (!folder) {
    throw new Error('Failed to initialize ZIP archive.');
  }

  for (const file of files) {
    folder.file(file.path, file.content);
  }

  // Embed the high-res generated app launcher artwork for store listing / mipmap reference
  if (iconAssetUrl) {
    try {
      const response = await fetch(iconAssetUrl);
      if (response.ok) {
        const blob = await response.blob();
        folder.file('assets/play-store-icon-512.jpg', blob);
      }
    } catch {
      // Non-fatal: adaptive vector XML icon is already embedded in res/drawable
    }
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const filename = `${rootSlug}-v${config.versionName.replace(/[^a-zA-Z0-9.-]/g, '')}.zip`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2500);

  return {
    filename,
    fileCount: files.length + (iconAssetUrl ? 1 : 0),
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
  };
}
