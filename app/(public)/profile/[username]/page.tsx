
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/server";
import { getProfile } from "@/lib/queries/profile";
import ProfileEditor from "@/components/ui/ProfileEditor";
import PublicWishCard from "@/components/ui/PublicWishCard";

type Props = {
  params: Promise<{ username: string }>;
};

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;

  const profile = await getProfile(username);

  if (!profile) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = user?.id === profile.id;

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <section className="border rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={`${profile.username}'s profile picture`}
              className="h-24 w-24 rounded-full object-cover"
            />
          ) : (
            <div className="h-24 w-24 rounded-full bg-gray-200 flex items-center justify-center text-3xl font-semibold">
              {profile.username.charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <h1 className="text-2xl font-bold">
              @{profile.username}
            </h1>

            <p className="text-sm text-gray-500">
              Joined{" "}
              {new Date(profile.created_at).toLocaleDateString(
                "en-US",
                {
                  month: "long",
                  year: "numeric",
                }
              )}
            </p>
          </div>
        </div>

        {isOwner && (
          <p className="text-sm">
            {user.email}
          </p>
        )}
      </section>

      {isOwner && (
        <ProfileEditor
          username={profile.username}
          avatarUrl={profile.avatarUrl}
        />
      )}

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">
          {isOwner ? "Your Public Wishes" : `${profile.username}'s Public Wishes`}
        </h2>

        {profile.wishes.length === 0 ? (
          <p className="text-gray-500">
            No public wishes yet.
          </p>
        ) : (
          <div className="space-y-4">
            {profile.wishes.map((wish) => (
              <PublicWishCard
                key={wish.id}
                wish={wish}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
