// File-saving utilities for exporting chat artifacts.
//
// Stage 10: prefers the File System Access API (showSaveFilePicker) when
// available in the browser, and falls back to the classic anchor + Blob
// download technique when it is not (or when the picker itself fails for
// a reason other than a user cancel).
//
// A user cancel (AbortError thrown by the picker) is treated as a silent
// no-op: nothing is saved, nothing is thrown, and the fallback is NOT
// invoked. This avoids a surprising "second save dialog" after the user
// already said no.
//
// Return value:
//   - On a successful File System Access save: the name the user
//     actually chose in the picker (which may differ from the suggested
//     name if the user renamed the file in the dialog).
//   - On the Blob fallback path: the proposed filename, because the
//     fallback download does not let the browser surface a user-chosen
//     name back to the page.
//   - On a user cancel: null. Callers can use this to distinguish
//     "saved" from "dismissed" without having to catch an error.

interface FileSystemWritableFileStream extends WritableStream {
  write(data: string | BufferSource | Blob): Promise<void>;
  close(): Promise<void>;
}

interface FileSystemFileHandle {
  // The name the user chose in the picker. May differ from the
  // suggested name when the user renamed the file before saving.
  readonly name: string;
  createWritable(): Promise<FileSystemWritableFileStream>;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

interface WindowWithFileSystem extends Window {
  showSaveFilePicker?: (
    options?: SaveFilePickerOptions,
  ) => Promise<FileSystemFileHandle>;
}

// Returns true when the current browser supports the File System
// Access API.
export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return (
    typeof (window as WindowWithFileSystem).showSaveFilePicker === 'function'
  );
}

// Returns true when the error represents a user cancel (AbortError).
function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

// Extracts the file extension from a filename (including the leading
// dot). Returns an empty string when there is no extension.
function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx) : '';
}

// Saves a text file to the user's device.
//
// Strategy:
//   1. If the File System Access API is available, ask the user where
//      to save the file via the native picker.
//   2. If the API is not available, or the picker itself throws for a
//      reason other than a user cancel, fall back to a Blob download.
//
// A user cancel (AbortError from the picker) resolves to null.
//
// Returns the name of the file that was actually saved (the user-chosen
// name in the File System Access path, the proposed name in the Blob
// fallback path), or null when the user cancelled.
export async function saveTextFile(
  filename: string,
  content: string,
  mimeType: string,
): Promise<string | null> {
  const extendedWindow = window as WindowWithFileSystem;
  const picker = extendedWindow.showSaveFilePicker;

  if (typeof picker === 'function') {
    const extension = getExtension(filename);
    try {
      const handle = await picker.call(extendedWindow, {
        suggestedName: filename,
        types: extension
          ? [
              {
                description: 'File',
                accept: { [mimeType]: [extension] },
              },
            ]
          : undefined,
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      // The handle exposes the name the user actually chose; if they
      // renamed the file in the picker, that new name is what we return.
      return handle.name || filename;
    } catch (err) {
      if (isAbortError(err)) {
        // The user cancelled the save dialog: do nothing.
        return null;
      }
      // Any other error falls through to the classic download path.
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Release the object URL on the next tick so the download has time
  // to start in all browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0);
  // The Blob fallback does not surface a user-chosen name back to the
  // page; report the proposed filename as the saved one.
  return filename;
}