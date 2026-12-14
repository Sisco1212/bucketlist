
"use client";

import type { FeedWish } from "@/types/feed";
import { useState } from "react";
import { toggleWishCheer, copyWish } from "@/actions/wishes";
import Link from "next/link";

type FeedCardProps = {
  wish: FeedWish;
  currentUserId: string | null;
};

export default function FeedCard({
  wish,
  currentUserId,
}: FeedCardProps) {
  const initialCheers = wish.wish_cheers ?? [];

  const [cheerCount, setCheerCount] = useState(
    initialCheers.length
  );

  const [hasCheered, setHasCheered] = useState(
    initialCheers.some(
      (cheer) => cheer.user_id === currentUserId
    )
  );

  const [isUpdating, setIsUpdating] = useState(false);
  const [copied, setCopied] = useState(wish.hasCopied ?? false);
  const [copying, setCopying] = useState(false);

  const handleToggleCheer = async () => {
    const previousCheered = hasCheered;
    const previousCount = cheerCount;

    setIsUpdating(true);

    if (hasCheered) {
      setHasCheered(false);
      setCheerCount((count) => count - 1);
    } else {
      setHasCheered(true);
      setCheerCount((count) => count + 1);
    }

    try {
      const result = await toggleWishCheer(wish.id);

      if (!result.success) {
        throw new Error(result.message);
      }
    } catch {
      setHasCheered(previousCheered);
      setCheerCount(previousCount);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyWish = async () => {
    setCopying(true);

    try {
      const result = await copyWish(wish.id);

      if (!result.success) {
        alert(result.message);
        return;
      }

      setCopied(true);
    } catch {
      alert("Something went wrong while adding this wish.");
    } finally {
      setCopying(false);
    }
  };

  console.log("Feed ownership and copy check:", {
    title: wish.title,
    wishUserId: wish.user_id,
    currentUserId,
    isOwner: wish.isOwner,
    hasCopied: wish.hasCopied,
  });

  return (
    <div className="border rounded-lg p-4 space-y-2">
      {wish.imageUrl && (
        <img
          src={wish.imageUrl}
          alt={wish.title}
          loading="lazy"
          decoding="async"
          className="w-full max-h-[420px] object-contain rounded-lg"
        />
      )}

      {wish.profiles && (
  <Link
    href={`/profile/${encodeURIComponent(wish.profiles.username)}`}
    className="flex items-center gap-3 w-fit"
  >
    {wish.profiles.avatarUrl ? (
      <img
        src={wish.profiles.avatarUrl}
        alt=""
        className="h-9 w-9 rounded-full object-cover"
      />
    ) : (
      <span className="h-9 w-9 rounded-full bg-gray-200 flex items-center justify-center font-semibold">
        {wish.profiles.username.charAt(0).toUpperCase()}
      </span>
    )}

    <span>@{wish.profiles.username}</span>
  </Link>
)}

      <h2 className="text-xl font-semibold">
        {wish.title}
      </h2>

      {wish.description && (
        <p>{wish.description}</p>
      )}

      <p>{wish.status}</p>

      {wish.inspiredBy && (
        <p className="text-sm italic text-gray-500">
          Inspired by @{wish.inspiredBy}
        </p>
      )

      }

      <p>Cheers: {cheerCount}</p>

      <p>
        {hasCheered
          ? "You already cheered this."
          : "You haven't cheered yet."}
      </p>

      <button
        type="button"
        disabled={isUpdating}
        onClick={handleToggleCheer}
      >
        🪣 {hasCheered ? "Cheered" : "Cheer"} ({cheerCount})
      </button>

      {!wish.isOwner && (
        <button
          type="button"
          disabled={copying || copied || !currentUserId}
          onClick={handleCopyWish}
          className="flex items-center gap-2 rounded-md border px-3 py-2 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          {copying
            ? "Adding..."
            : copied
            ? "✔ Added"
            : !currentUserId
            ? "Login to Add"
            : "➕ Add to My Bucket"}
        </button>
      )}
    </div>
  );
}
