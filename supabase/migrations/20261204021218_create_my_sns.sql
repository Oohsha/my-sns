begin;

create schema if not exists mysns_private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null unique,
  bio text,
  created_at timestamptz not null default now(),
  constraint nickname_length check (char_length(nickname) between 2 and 24),
  constraint nickname_path_safe check (nickname !~ '[[:space:][:cntrl:]/%?#]')
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  content text not null default '',
  image_path text unique,
  created_at timestamptz not null default now(),
  constraint post_content_length check (char_length(content) <= 4000),
  constraint post_content_required check (btrim(content) <> '' or image_path is not null),
  constraint post_image_owner check (
    image_path is null or (
      split_part(image_path, '/', 1) = author_id::text
      and image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
    )
  )
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  content text not null,
  created_at timestamptz not null default now(),
  constraint comment_content_length check (char_length(btrim(content)) between 1 and 500)
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  following_id uuid not null references public.profiles (id) on delete cascade,
  primary key (follower_id, following_id),
  constraint no_self_follow check (follower_id <> following_id)
);

create index posts_created_idx on public.posts (created_at desc, id desc);
create index posts_author_created_idx on public.posts (author_id, created_at desc);
create index comments_post_idx on public.comments (post_id, created_at, id);
create index comments_author_idx on public.comments (author_id);
create index follows_following_idx on public.follows (following_id);

create function mysns_private.create_profile()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, btrim(new.raw_user_meta_data ->> 'nickname'));
  return new;
end;
$$;
revoke execute on function mysns_private.create_profile() from public, anon, authenticated;
create trigger my_sns_create_profile
  after insert on auth.users
  for each row execute function mysns_private.create_profile();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;

revoke all on public.profiles, public.posts, public.comments, public.follows
  from public, anon, authenticated;
grant select on public.profiles, public.posts, public.comments, public.follows
  to anon, authenticated;
grant insert (content, image_path), update (content), delete on public.posts to authenticated;
grant insert (post_id, content), delete on public.comments to authenticated;
grant insert (following_id), delete on public.follows to authenticated;

create policy "public profiles" on public.profiles for select to anon, authenticated using (true);
create policy "public posts" on public.posts for select to anon, authenticated using (true);
create policy "public comments" on public.comments for select to anon, authenticated using (true);
create policy "public follows" on public.follows for select to anon, authenticated using (true);
create policy "create own posts" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "edit own posts" on public.posts for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
create policy "delete own posts" on public.posts for delete to authenticated
  using ((select auth.uid()) = author_id);
create policy "create own comments" on public.comments for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "delete own comments" on public.comments for delete to authenticated
  using ((select auth.uid()) = author_id);
create policy "follow as self" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id);
create policy "unfollow as self" on public.follows for delete to authenticated
  using ((select auth.uid()) = follower_id);

create function public.my_sns_feed()
returns setof public.posts
language sql
stable
security invoker set search_path = ''
as $$
  select p.*
  from public.posts p
  where p.author_id = (select auth.uid())
     or exists (
       select 1 from public.follows f
       where f.follower_id = (select auth.uid()) and f.following_id = p.author_id
     );
$$;
revoke execute on function public.my_sns_feed() from public, anon;
grant execute on function public.my_sns_feed() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('my-sns-images', 'my-sns-images', true, 4000000, array['image/webp']);

create policy "upload own sns images" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'my-sns-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
  );
create policy "read own sns image metadata" on storage.objects for select to authenticated
  using (bucket_id = 'my-sns-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own sns images" on storage.objects for delete to authenticated
  using (bucket_id = 'my-sns-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
