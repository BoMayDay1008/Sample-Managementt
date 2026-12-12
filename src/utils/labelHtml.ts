import { getTrayById } from '@/constants/rack';
import { SampleItem } from '@/types/sample';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildQrLabelHtml(sample: SampleItem, qrBase64Png?: string): string {
  const tray = sample.trayId ? getTrayById(sample.trayId) : null;
  const headerRight = tray
    ? `${tray.title.toUpperCase()} • ${tray.label}`
    : sample.storageLocation.toUpperCase();

  const qrImgTag = qrBase64Png
    ? `<img src="data:image/png;base64,${qrBase64Png}" alt="QR Code" style="width:128px;height:128px;display:block;" />`
    : `<div style="width:128px;height:128px;border:2px dashed #1D5FB8;display:flex;align-items:center;justify-content:center;font-size:11px;color:#1D5FB8;text-align:center;padding:8px;">QR<br/>${escapeHtml(sample.qrCode)}</div>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tem QR - ${escapeHtml(sample.appId)}</title>
  <style>
    @page { size: 90mm 56mm; margin: 4mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif; }
    body { margin: 0; padding: 12px; background: #fff; color: #111; display: flex; justify-content: center; }
    .label {
      width: 356px;
      border: 2px solid #0F3770;
      border-radius: 12px;
      overflow: hidden;
      background: #fff;
    }
    .header {
      background: #1D5FB8;
      color: #fff;
      padding: 8px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .header-title { font-size: 11px; font-weight: 700; letter-spacing: 0.6px; }
    .header-tray { font-size: 10.5px; font-weight: 600; opacity: 0.95; }
    .body {
      padding: 12px;
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .qr-box {
      border: 1px solid #D1D1D6;
      border-radius: 8px;
      padding: 4px;
      background: #fff;
      flex-shrink: 0;
    }
    .info { flex: 1; min-width: 0; }
    .loc-badge {
      display: inline-block;
      background: #EAF2FF;
      color: #0F3770;
      border: 1.5px solid #1D5FB8;
      font-size: 15px;
      font-weight: 800;
      padding: 2px 9px;
      border-radius: 7px;
      margin-bottom: 5px;
    }
    .name {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.25;
      margin-bottom: 5px;
      color: #000;
    }
    .meta {
      font-size: 11px;
      color: #3A3A3C;
      margin-bottom: 2.5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .footer {
      border-top: 1px solid #E5E5EA;
      padding: 6px 12px;
      font-size: 10px;
      color: #636366;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="header">
      <span class="header-title">MẪU CHUẨN IQC</span>
      <span class="header-tray">${escapeHtml(headerRight)}</span>
    </div>
    <div class="body">
      <div class="qr-box">${qrImgTag}</div>
      <div class="info">
        <div class="loc-badge">${escapeHtml(sample.appId)}</div>
        <div class="name">${escapeHtml(sample.name)}</div>
        <div class="meta">Mã mẫu: ${escapeHtml(sample.sampleCode)}</div>
        <div class="meta">Mã SP: ${escapeHtml(sample.partNumber)}</div>
        <div class="meta">Vị trí: ${escapeHtml(sample.locationCode)}</div>
      </div>
    </div>
    <div class="footer">
      <span>QR: ${escapeHtml(sample.qrCode)}</span>
      <span>Bảo quản: ${escapeHtml(sample.storageLocation)}</span>
    </div>
  </div>
</body>
</html>`;
}
