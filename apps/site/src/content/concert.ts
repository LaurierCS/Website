/**
 * The little concert the presidents' cards put on when someone clicks one: the songs it can play, how long it
 * lasts, and its words. One song is picked at random each time it starts. A song is one more entry.
 *
 * `audio` is a clip the page plays itself, so it can fade in, follow the volume tab and drive the bars round the
 * cards. Files in `public/concert/` are kept out of git (see .gitignore): only songs we may host (NCS, royalty
 * free) go live. With no file there, the show still runs, silently, with the bars on a steady beat.
 */
export type ConcertSong = Readonly<{
  title: string;
  artist: string;
  /** The cover, shown as the record's label. */
  cover: string;
  /** The song on Spotify, for "Listen on Spotify". */
  spotify: string;
  /** The clip, from `public/`. */
  audio: string;
  /** Where in the song the show starts, in seconds. */
  startAtS: number;
  /** Whose pick it is, under the record. */
  pickedBy: string;
}>;

export const CONCERT = {
  /**
   * How long the show lasts, how long the lights and the music take to come up, and to go down. In seconds. The
   * show matches the song's 30-second clip, so the music doesn't stop before the lights do.
   */
  lengthS: 30,
  buildUpS: 2,
  fadeOutS: 1.5,
  /** The volume it starts at, 0 to 1. */
  volume: 0.6,
  /**
   * A new crowd surfer is passed over the crowd this often, taking this long to cross, in seconds. A new one can
   * start while the last is still on its way.
   */
  surferEveryS: 8,
  surferCrossS: 10,
  /** Who gets passed over the crowd, in turn. */
  surfers: ['doug', 'krill', 'coco'],
  /** The finale starts this long before the end, in seconds. */
  finaleS: 5,
  songs: [
    {
      title: 'Canned Heat',
      artist: 'Jamiroquai',
      cover: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02b735613556e4a572f98dbc28',
      spotify: 'https://open.spotify.com/track/0RWqE2ZaulvnN1i40qIhDh',
      audio: '/concert/song2 - Canned Heat - Jamiroquai.mp3',
      // The clip is already trimmed to the part we want, so the show starts at its beginning.
      startAtS: 0,
      pickedBy: 'Michelle',
    },
  ] satisfies readonly ConcertSong[],
  copy: {
    start: 'click me',
    startLabel: 'Start the concert',
    nowPlaying: 'Now playing',
    songChoice: 'Song choice',
    listen: 'Listen on Spotify',
    volume: 'Volume',
    end: 'End the show',
    /** What the fans in the crowd hold up. */
    signs: ['MICHELLE ♥', 'NAOMI 4 PRES', 'LCS!!'],
  },
} as const;
