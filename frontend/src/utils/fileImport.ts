// frontend/src/utils/fileImport.ts
//
// Reads a text file from the user's local machine. Two paths are
// supported, mirroring utils/fileExport.ts:
//
//   1. File System Access API (window.showOpenFilePicker). Chrome and
//      Edge take this path. Cancellation surfaces as AbortError and is
//      translated to a silent null, matching the export side.
//
//   2. Fallback <input type="file"> for browsers that do not implement
//      showOpenFilePicker (Firefox, Safari). Cancellation is signaled
//      through the modern "cancel" event on the input element; if that
//      event is unavailable, the promise simply never resolves, which
//      is the same observable behavior as a dialog that the user keeps
//      open indefinitely.
//
// The File System Access API types are declared locally to avoid a
// dependency on @types/wicg-file-system-access, exactly as fileExport.ts
// does for the write side.

export interface FilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface FileSystemFileHandle {
  getFile(): Promise<File>;
}

interface OpenFilePickerOptions {
  multiple?: boolean;
  excludeAcceptAllOption?: boolean;
  types?: FilePickerAcceptType[];
}

interface WindowWithFileSystemOpen extends Window {
  showOpenFilePicker?: (
    options?: OpenFilePickerOptions,
  ) => Promise<FileSystemFileHandle[]>;
}

export interface PickedFile {
  name: string;
  text: string;
}

function getFileSystemWindow(): WindowWithFileSystemOpen | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window as WindowWithFileSystemOpen;
}

// True when the browser exposes the File System Access API's open
// dialog. The fallback path works regardless of this value.
export function supportsFileSystemAccessOpen(): boolean {
  const w = getFileSystemWindow();
  return typeof w?.showOpenFilePicker === 'function';
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: unknown }).name === 'AbortError'
  );
}

// Opens a file picker restricted to the provided types, then reads the
// selected file as text.
//
// Returns null when the user cancels the picker. Throws when the file
// itself cannot be read (for example, a permission error after the
// picker closed).
export async function openTextFile(
  htmlAccept: string,
  pickerTypes: FilePickerAcceptType[],
): Promise<PickedFile | null> {
  const w = getFileSystemWindow();
  if (w?.showOpenFilePicker) {
    try {
      const handles = await w.showOpenFilePicker({
        multiple: false,
        excludeAcceptAllOption: false,
        types: pickerTypes,
      });
      const handle = handles[0];
      if (!handle) {
        return null;
      }
      const file = await handle.getFile();
      const text = await file.text();
      return { name: file.name, text };
    } catch (err) {
      if (isAbortError(err)) {
        return null;
      }
      throw err;
    }
  }

  return new Promise<PickedFile | null>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = htmlAccept;
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = (): void => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };

    const finish = (value: PickedFile | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(value);
    };

    const fail = (err: unknown): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      reject(err);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      file
        .text()
        .then((text) => finish({ name: file.name, text }))
        .catch((err) => fail(err));
    });

    // The "cancel" event on <input type="file"> is supported by recent
    // versions of every major browser. When it is not available, the
    // promise resolves only on change, which matches the previous
    // behavior of the picker dialog.
    input.addEventListener('cancel', () => {
      finish(null);
    });

    input.click();
  });
}