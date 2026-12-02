import { IndexedDbProfileImageRepository, ProfileImageRepository, ProfileImageService, PROFILE_IMAGE_MAX_BYTES } from './profile-image.service';

class MemoryImageRepository implements ProfileImageRepository {
  readonly values = new Map<string, Blob>();
  async put(id: string, image: Blob): Promise<void> { this.values.set(id, image); }
  async get(id: string): Promise<Blob | null> { return this.values.get(id) ?? null; }
  async delete(id: string): Promise<void> { this.values.delete(id); }
}

function pngBlob(): Blob {
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0])], { type: 'image/png' });
}

describe('ProfileImageService (F01-R1)', () => {
  let repository: MemoryImageRepository;
  let service: ProfileImageService;

  beforeEach(() => {
    repository = new MemoryImageRepository();
    service = new ProfileImageService(repository);
  });

  it.each([
    ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
    ['image/jpeg', [255, 216, 255, 0]],
    ['image/webp', [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]],
  ] as const)('accepts a correctly signed %s image', async (mimeType, bytes) => {
    await expect(service.validate(new Blob([new Uint8Array(bytes)], { type: mimeType }))).resolves.toBe(mimeType);
  });

  it('stores images by reference, restores them and removes them from the repository', async () => {
    const image = pngBlob();
    const imageRef = await service.save(image);
    expect(imageRef).toBeTruthy();
    expect(await service.load(imageRef)).toBe(image);
    expect(repository.values.has(imageRef)).toBe(true);

    await service.remove(imageRef);
    expect(await service.load(imageRef)).toBeNull();
    expect(repository.values.has(imageRef)).toBe(false);
  });

  it('rejects unsupported formats, mismatched signatures, empty files and oversize images', async () => {
    await expect(service.validate(new Blob(['gif'], { type: 'image/gif' }))).rejects.toThrow('PNG, JPEG ou WebP');
    await expect(service.validate(new Blob(['not png'], { type: 'image/png' }))).rejects.toThrow('não corresponde');
    await expect(service.validate(new Blob([], { type: 'image/png' }))).rejects.toThrow('até 5 MB');
    await expect(service.validate(new Blob([new Uint8Array(PROFILE_IMAGE_MAX_BYTES + 1)], { type: 'image/png' })))
      .rejects.toThrow('até 5 MB');
  });

  it('rejects malformed references', async () => {
    await expect(service.load(' ')).rejects.toThrow('Referência');
    await expect(service.remove('')).rejects.toThrow('Referência');
  });

  it('stores and deletes blobs through the IndexedDB repository', async () => {
    const records = new Map<string, Blob>();
    const request = <T>(result: T): IDBRequest<T> => {
      const value = { result, onsuccess: null, onerror: null } as unknown as IDBRequest<T>;
      queueMicrotask(() => value.onsuccess?.(new Event('success')));
      return value;
    };
    let lastTransaction: IDBTransaction | null = null;
    const completedRequest = <T>(result: T): IDBRequest<T> => {
      const value = request(result);
      queueMicrotask(() => lastTransaction?.oncomplete?.(new Event('complete')));
      return value;
    };
    const fakeStore = {
      put: (blob: Blob, id: string) => { records.set(id, blob); return completedRequest(id); },
      get: (id: string) => completedRequest(records.get(id)),
      delete: (id: string) => { records.delete(id); return completedRequest(undefined); },
    };
    const database = {
      objectStoreNames: { contains: () => false },
      createObjectStore: () => undefined,
      transaction: () => {
        lastTransaction = { objectStore: () => fakeStore, oncomplete: null, onabort: null, onerror: null } as unknown as IDBTransaction;
        return lastTransaction;
      },
    };
    const open = () => {
      const value = { result: database, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null } as unknown as IDBOpenDBRequest;
      queueMicrotask(() => {
        value.onupgradeneeded?.(new Event('upgradeneeded') as IDBVersionChangeEvent);
        value.onsuccess?.(new Event('success'));
      });
      return value;
    };
    vi.stubGlobal('indexedDB', { open });
    const indexedDb = new IndexedDbProfileImageRepository();
    const image = pngBlob();
    await indexedDb.put('ref', image);
    expect(await indexedDb.get('ref')).toBe(image);
    await indexedDb.delete('ref');
    expect(await indexedDb.get('ref')).toBeNull();
    vi.unstubAllGlobals();
  });
});
