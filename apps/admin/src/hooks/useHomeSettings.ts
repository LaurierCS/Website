/**
 * The home page's settings, loaded by TanStack Query, and the changes that save them: drawing on or off, the
 * sticky note and the room poster. Each change reads the settings again once it is saved.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getHomeSettings, setDrawingOn, setRoomPoster, setStickyLines } from '../lib/data/home-settings';
import type { CheckedImage } from '../lib/ui/images';

const HOME_SETTINGS_KEY = ['home-settings'] as const;

export function useHomeSettings() {
  return useQuery({ queryKey: HOME_SETTINGS_KEY, queryFn: getHomeSettings });
}

function useRefreshHomeSettings() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: HOME_SETTINGS_KEY });
}

export function useSetDrawingOn() {
  const refresh = useRefreshHomeSettings();
  return useMutation({ mutationFn: (on: boolean) => setDrawingOn(on), onSuccess: refresh });
}

export function useSetStickyLines() {
  const refresh = useRefreshHomeSettings();
  return useMutation({ mutationFn: (lines: readonly string[]) => setStickyLines(lines), onSuccess: refresh });
}

type PosterChange = Readonly<{ image: CheckedImage | null; currentPath: string | null }>;

export function useSetRoomPoster() {
  const refresh = useRefreshHomeSettings();
  return useMutation({
    mutationFn: ({ image, currentPath }: PosterChange) => setRoomPoster(image, currentPath),
    onSuccess: refresh,
  });
}
