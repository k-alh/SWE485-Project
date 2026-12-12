import { parse } from 'node-html-parser';

/**
 * Reader for public Telegram channels through their official web preview,
 * t.me/s/<channel>, which Telegram serves to anyone without an account. Only
 * public channels have this page; groups and private chats are never read.
 */

export interface TelegramPost {
  /** "channel/123" */
  id: string;
  /** https://t.me/channel/123 */
  url: string;
  date: string | null;
  text: string;
  /** Links in the post text, excluding links back to Telegram. */
  links: string[];
}

const TELEGRAM_HOSTS = /^(?:www\.)?(?:t\.me|telegram\.me)$/i;

/** "https://t.me/SALTRAI" or ".../s/SALTRAI" → the preview URL; null for anything else. */
export function telegramPreviewUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!TELEGRAM_HOSTS.test(parsed.host)) return null;
  const parts = parsed.pathname.split('/').filter(Boolean);
  const name = parts[0] === 's' ? parts[1] : parts[0];
  // Invite links (+abc, joinchat) are private: no preview exists.
  if (!name || name.startsWith('+') || name === 'joinchat' || !/^[A-Za-z0-9_]{4,64}$/.test(name)) return null;
  return `https://t.me/s/${name}`;
}

function textWithBreaks(html: string): string {
  return parse(html.replace(/<br\s*\/?>/gi, '\n')).text.replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();
}

export function parseTelegramPage(html: string): TelegramPost[] {
  const posts: TelegramPost[] = [];
  for (const message of parse(html).querySelectorAll('.tgme_widget_message')) {
    const id = message.getAttribute('data-post');
    if (!id || !/^[A-Za-z0-9_]+\/\d+$/.test(id)) continue;
    const body = message.querySelector('.tgme_widget_message_text');
    const text = body ? textWithBreaks(body.innerHTML) : '';
    const links = (body?.querySelectorAll('a') ?? [])
      .map((anchor) => anchor.getAttribute('href') ?? '')
      .filter((href) => /^https?:\/\//i.test(href))
      .filter((href) => !TELEGRAM_HOSTS.test(new URL(href).host));
    posts.push({
      id,
      url: `https://t.me/${id}`,
      date: message.querySelector('time')?.getAttribute('datetime') ?? null,
      text,
      links: [...new Set(links)],
    });
  }
  return posts;
}
