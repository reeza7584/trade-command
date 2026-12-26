/**
 * Triggers a local download of generated text without sending it anywhere.
 */
export function downloadTextFile({
  content,
  filename,
  mimeType = 'text/plain;charset=utf-8',
}) {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error('File downloads are not available in this environment.');
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // The object URL may already be released on page teardown.
      }
    }, 0);
  }
  return { filename, bytes: blob.size };
}
