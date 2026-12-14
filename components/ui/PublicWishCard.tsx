
import type { Wish } from "@/types/wish";

type Props = {
  wish: Wish;
};

export default function PublicWishCard({ wish }: Props) {
  return (
    <article className="border rounded-xl p-4 space-y-3">
      {wish.imageUrl && (
        <img
          src={wish.imageUrl}
          alt={wish.title}
          loading="lazy"
          decoding="async"
          className="w-full max-h-[420px] object-contain rounded-lg"
        />
      )}

      <h3 className="text-xl font-semibold">
        {wish.title}
      </h3>

      {wish.description && (
        <p>{wish.description}</p>
      )}

      <p className="text-sm text-gray-500">
        {wish.status}
      </p>
    </article>
  );
}
