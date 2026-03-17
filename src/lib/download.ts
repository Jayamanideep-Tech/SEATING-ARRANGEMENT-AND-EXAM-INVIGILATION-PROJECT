export const downloadBlobSafely = (blob: Blob, fileName: string, mimeType?: string) => {
  const safeBlob = mimeType ? new Blob([blob], { type: mimeType }) : blob;
  const blobUrl = URL.createObjectURL(safeBlob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};
