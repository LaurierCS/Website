/** The photo library loaded and cached by TanStack Query, and uploading a batch to it. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { listPhotos, uploadPhoto } from '../lib/data/photos';
import { messageFor } from '../lib/server/errors';
import { preparePhoto } from '../lib/ui/prepare-photo';
import type { BatchDefaults } from '../types/photo';

// Every library query starts with this key, so one invalidation refreshes all of them.
const PHOTOS_KEY = ['photos', 'library'] as const;

export function usePhotos() {
  return useQuery({ queryKey: PHOTOS_KEY, queryFn: listPhotos });
}

function useRefreshPhotos() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PHOTOS_KEY });
}

export type UploadStatus = 'waiting' | 'uploading' | 'done' | 'failed';

/** One file in a batch, as the upload list shows it. `problem` says why a failed file failed. */
export type UploadItem = Readonly<{ id: string; name: string; status: UploadStatus; problem: string | null }>;

/**
 * Uploads a batch of files one after another with the same defaults, tracking each file so the page can show
 * progress and offer to retry the ones that failed. The library refreshes once the batch is finished.
 */
export function useUploadBatch() {
  const refresh = useRefreshPhotos();
  const [items, setItems] = useState<readonly UploadItem[]>([]);
  // The files themselves, by item id, kept for retries. They aren't shown, so they stay out of state.
  const files = useRef(new Map<string, File>());

  const setItem = (id: string, status: UploadStatus, problem: string | null = null) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status, problem } : item)));

  // One at a time: a batch of 50 photos would otherwise shrink 50 photos at once and run the phone out of memory.
  async function upload(ids: readonly string[], defaults: BatchDefaults) {
    for (const id of ids) {
      const file = files.current.get(id);
      if (!file) continue;
      setItem(id, 'uploading');
      try {
        const prepared = await preparePhoto(file);
        if (prepared.kind === 'rejected') {
          setItem(id, 'failed', prepared.reason);
          continue;
        }
        await uploadPhoto(prepared.photo, defaults);
        setItem(id, 'done');
      } catch (error) {
        setItem(id, 'failed', messageFor(error));
      }
    }
    await refresh();
  }

  return {
    items,
    /** Adds the files to the list and uploads them. */
    start(chosen: readonly File[], defaults: BatchDefaults) {
      const added = chosen.map((file) => {
        const id = crypto.randomUUID();
        files.current.set(id, file);
        return { id, name: file.name, status: 'waiting' as const, problem: null };
      });
      setItems((current) => [...current, ...added]);
      void upload(added.map((item) => item.id), defaults); // progress shows through `items`
    },
    /** Uploads the failed files again. */
    retryFailed(defaults: BatchDefaults) {
      const failed = items.filter((item) => item.status === 'failed').map((item) => item.id);
      for (const id of failed) setItem(id, 'waiting');
      void upload(failed, defaults); // progress shows through `items`
    },
    busy: items.some((item) => item.status === 'waiting' || item.status === 'uploading'),
  };
}
