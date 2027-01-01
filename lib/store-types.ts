export type StoredContentEntry = {
  id: string;
  kind: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  startsAt: string | null;
  endsAt: string | null;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type StoredMediaAsset = {
  id: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  caption: string;
  createdAt: string;
};

export type StoredActivityLog = {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
};

export type StoredAuthConfig = {
  adminPassword?: string;
  sitePassword?: string;
  adminPasswordHash?: string;
  sitePasswordHash?: string;
  updatedAt?: string;
};

export type StoredSettings = Record<string, string | number | boolean>;
