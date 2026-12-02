import { Inject, Injectable, InjectionToken } from '@angular/core';

export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ProfileImageMimeType = typeof PROFILE_IMAGE_MIME_TYPES[number];

export interface ProfileImageRepository {
  put(id: string, image: Blob): Promise<void>;
  get(id: string): Promise<Blob | null>;
  delete(id: string): Promise<void>;
}

export const PROFILE_IMAGE_REPOSITORY = new InjectionToken<ProfileImageRepository>('PROFILE_IMAGE_REPOSITORY', {
  providedIn: 'root',
  factory: () => new IndexedDbProfileImageRepository(),
});

@Injectable({ providedIn: 'root' })
export class ProfileImageService {
  constructor(@Inject(PROFILE_IMAGE_REPOSITORY) private readonly repository: ProfileImageRepository) {}

  async validate(image: Blob): Promise<ProfileImageMimeType> {
    if (!(image instanceof Blob)) throw new Error('Selecione um arquivo de imagem válido.');
    if (image.size === 0 || image.size > PROFILE_IMAGE_MAX_BYTES) {
      throw new Error('A imagem deve ter até 5 MB.');
    }
    const mimeType = image.type.toLocaleLowerCase();
    if (!(PROFILE_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)) {
      throw new Error('Use uma imagem PNG, JPEG ou WebP.');
    }
    const header = new Uint8Array(await image.slice(0, 12).arrayBuffer());
    if (!hasExpectedSignature(header, mimeType as ProfileImageMimeType)) {
      throw new Error('O conteúdo do arquivo não corresponde ao formato informado.');
    }
    return mimeType as ProfileImageMimeType;
  }

  async save(image: Blob): Promise<string> {
    await this.validate(image);
    const id = createImageId();
    await this.repository.put(id, image);
    return id;
  }

  async load(id: string): Promise<Blob | null> {
    if (!validImageId(id)) throw new Error('Referência de imagem inválida.');
    return this.repository.get(id);
  }

  async remove(id: string): Promise<void> {
    if (!validImageId(id)) throw new Error('Referência de imagem inválida.');
    await this.repository.delete(id);
  }
}

export class IndexedDbProfileImageRepository implements ProfileImageRepository {
  private database: Promise<IDBDatabase> | null = null;

  put(id: string, image: Blob): Promise<void> {
    return this.run<IDBValidKey>('readwrite', (store) => store.put(image, id)).then(() => undefined);
  }

  get(id: string): Promise<Blob | null> {
    return this.run<Blob | undefined>('readonly', (store) => store.get(id)).then((value) => value ?? null);
  }

  delete(id: string): Promise<void> {
    return this.run<undefined>('readwrite', (store) => store.delete(id)).then(() => undefined);
  }

  private run<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return this.open().then((database) => new Promise<T>((resolve, reject) => {
      let transaction: IDBTransaction;
      try {
        transaction = database.transaction('profile-images', mode);
        const request = operation(transaction.objectStore('profile-images'));
        let result: T | undefined;
        request.onsuccess = () => { result = request.result; };
        request.onerror = () => reject(request.error ?? new Error('Falha ao acessar a imagem do perfil.'));
        transaction.oncomplete = () => resolve(result as T);
        transaction.onabort = () => reject(transaction.error ?? new Error('Operação de imagem cancelada.'));
        transaction.onerror = () => reject(transaction.error ?? new Error('Falha na transação de imagem.'));
      } catch (error) {
        reject(error);
      }
    }));
  }

  private open(): Promise<IDBDatabase> {
    if (this.database) return this.database;
    if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB não está disponível neste navegador.'));
    this.database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('amandoka-magicka-profile-images', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('profile-images')) request.result.createObjectStore('profile-images');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento das imagens.'));
      request.onblocked = () => reject(new Error('O armazenamento das imagens está bloqueado por outra aba.'));
    }).catch((error: unknown) => {
      this.database = null;
      throw error;
    });
    return this.database;
  }
}

function hasExpectedSignature(header: Uint8Array, mimeType: ProfileImageMimeType): boolean {
  if (mimeType === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte);
  if (mimeType === 'image/jpeg') return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  return header.length >= 12
    && String.fromCharCode(...header.slice(0, 4)) === 'RIFF'
    && String.fromCharCode(...header.slice(8, 12)) === 'WEBP';
}

function validImageId(id: string): boolean { return typeof id === 'string' && id.trim().length > 0 && id.length <= 128; }

function createImageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
