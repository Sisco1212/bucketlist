
import type { Wish } from "./wish";

export type FeedWish = Wish & {
  profiles: {
    username: string;
    avatar_path: string | null;
    avatarUrl: string | null;
  } | null;
  wish_cheers: {
    user_id: string;
  }[];
  isOwner: boolean;
  hasCopied: boolean;
  inspiredBy: string | null;
};
