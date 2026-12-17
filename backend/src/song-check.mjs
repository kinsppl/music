// Only real songs reach the speaker. Every video is checked on what YouTube itself reports:
//   - a song: YouTube's Music category, a music topic, or an official "- Topic"/VEVO channel
//   - a song's length: 1 to 7 minutes (the same limit as the auto playlist)
//   - not age-restricted, and no explicit words in the title
// The lyrics themselves can't be read, so the Telegram Remove button stays the backup.
export const MIN_SECONDS = 60, MAX_SECONDS = 420;
const EXPLICIT = /\b(explicit|uncensored|dirty version|nsfw|18\+|porn\w*|f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|n[i1]gg\w*|wh[o0]re\w*|slut\w*|c[u*]nt\w*|d[i1]ck\w*|pussy\w*|twerk\w*|strip\s?club)\b/i;

export function reviewSong(v, seconds) {
  const s = v?.snippet || {}, c = v?.contentDetails || {};
  const title = String(s.title || '');
  if (c.contentRating?.ytRating === 'ytAgeRestricted' || EXPLICIT.test(title)) return {ok: false, reason: 'explicit', message: "That song isn't allowed here. Please pick a clean song."};
  if (seconds > MAX_SECONDS) return {ok: false, reason: 'long', message: "That's too long for a song. Songs must be 1 to 7 minutes."};
  if (seconds < MIN_SECONDS) return {ok: false, reason: 'short', message: "That's too short for a song. Songs must be 1 to 7 minutes."};
  const music = s.categoryId === '10'
    || (v?.topicDetails?.topicCategories || []).some(t => /\/wiki\/(Music|.*_music|Hip_hop|Pop|Rock|Gospel|Reggae|Soul|Jazz|Electronic)/i.test(t))
    || / - Topic$/.test(s.channelTitle || '') || /vevo/i.test(s.channelTitle || '');
  if (!music) return {ok: false, reason: 'not_music', message: "That doesn't look like a song. Only music videos can be played."};
  return {ok: true};
}
