// Read-only import of user-owned data and images; application packaging was retired.
export const DEFAULT_LOCAL_RAQIM_PATH = 'RAQIM';

export interface MinimalFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

export interface MinimalDirectoryHandle {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<MinimalDirectoryHandle | MinimalFileHandle>;
}

export async function collectFilesFromDirectoryHandle(
  dirHandle: MinimalDirectoryHandle
): Promise<{ dataFiles: File[]; photoFiles: File[] }> {
  const dataFiles: File[] = [];
  const photoFiles: File[] = [];

  async function walk(handle: MinimalDirectoryHandle): Promise<void> {
    for await (const entry of handle.values()) {
      if (entry.kind === 'directory') {
        await walk(entry);
      } else {
        const file = await entry.getFile();
        const lower = file.name.toLowerCase();
        if (/\.(png|jpe?g|webp|svg|gif)$/i.test(lower)) {
          photoFiles.push(file);
        } else if (/\.(json|csv|tsv|txt|data\.js)$/i.test(lower)) {
          dataFiles.push(file);
        }
      }
    }
  }

  await walk(dirHandle);
  return { dataFiles, photoFiles };
}
