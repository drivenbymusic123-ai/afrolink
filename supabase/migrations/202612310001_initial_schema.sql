create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 300),
  country text not null default '',
  city text,
  website text,
  avatar_url text,
  cover_url text,
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 5000),
  media_url text,
  media_type text check (media_type in ('image', 'video')),
  created_at timestamptz not null default now(),
  check (char_length(content) > 0 or media_url is not null)
);
create index posts_created_at_idx on public.posts(created_at desc);
create index posts_author_created_idx on public.posts(author_id, created_at desc);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_idx on public.follows(followed_id);

create table public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index likes_post_idx on public.likes(post_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index comments_post_created_idx on public.comments(post_id, created_at);

create table public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_url text,
  content text not null default '' check (char_length(content) <= 1000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (media_url is not null or content <> '')
);
create index stories_expiry_idx on public.stories(expires_at);

create table public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create table public.story_reactions (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null check (char_length(reaction) between 1 and 8),
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('follow', 'like', 'comment', 'reply', 'mention', 'message', 'story_reaction')),
  post_id uuid references public.posts(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_inbox_idx on public.notifications(recipient_id, created_at desc);

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 3 and 40),
  slug text not null unique,
  description text not null default '' check (char_length(description) <= 500),
  category text not null,
  creator_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content text not null default '' check (char_length(content) <= 5000),
  created_at timestamptz not null default now()
);
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null unique references public.posts(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 500),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  expires_at timestamptz
);
create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_index smallint not null check (option_index between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create table public.hashtags (
  id uuid primary key default gen_random_uuid(),
  tag text not null unique check (tag ~ '^[a-zA-Z0-9_]{1,100}$'),
  created_at timestamptz not null default now()
);
create table public.post_hashtags (
  post_id uuid not null references public.posts(id) on delete cascade,
  hashtag_id uuid not null references public.hashtags(id) on delete cascade,
  primary key (post_id, hashtag_id)
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'post', 'comment')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create index reports_status_created_idx on public.reports(status, created_at);
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 5000),
  media_url text,
  created_at timestamptz not null default now(),
  check (content <> '' or media_url is not null)
);
create index messages_conversation_idx on public.messages(conversation_id, created_at desc);

create table public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name, country)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', 'user_' || substr(new.id::text, 1, 12))),
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), 'New member'),
    coalesce(new.raw_user_meta_data ->> 'country', '')
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.add_community_creator()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.community_members (community_id, user_id, role)
  values (new.id, new.creator_id, 'admin');
  return new;
end;
$$;
create trigger on_community_created
  after insert on public.communities
  for each row execute procedure public.add_community_creator();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_conversation_member(conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_members.conversation_id = $1
      and conversation_members.user_id = auth.uid()
  );
$$;
revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

create or replace function public.create_conversation(recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  initiator_id uuid := auth.uid();
  new_conversation_id uuid;
begin
  if initiator_id is null then
    raise exception 'Authentication required';
  end if;
  if recipient_id is null or recipient_id = initiator_id then
    raise exception 'Choose another Afrolink member';
  end if;
  if not exists (select 1 from public.profiles where id = recipient_id) then
    raise exception 'Recipient not found';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = initiator_id and blocked_id = recipient_id)
       or (blocker_id = recipient_id and blocked_id = initiator_id)
  ) then
    raise exception 'This conversation is not available';
  end if;

  insert into public.conversations (created_by) values (initiator_id)
  returning id into new_conversation_id;
  insert into public.conversation_members (conversation_id, user_id)
  values (new_conversation_id, initiator_id), (new_conversation_id, recipient_id);
  return new_conversation_id;
end;
$$;
revoke all on function public.create_conversation(uuid) from public;
grant execute on function public.create_conversation(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.bookmarks enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.story_reactions enable row level security;
alter table public.notifications enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
alter table public.hashtags enable row level security;
alter table public.post_hashtags enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.admin_users enable row level security;

create policy "Profiles are public" on public.profiles for select using (true);
create policy "Users update their own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "Users create their own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Posts are public" on public.posts for select using (true);
create policy "Users create posts as themselves" on public.posts for insert with check (auth.uid() = author_id);
create policy "Authors update their posts" on public.posts for update using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "Authors delete their posts" on public.posts for delete using (auth.uid() = author_id);
create policy "Platform admins remove posts" on public.posts for delete using (public.is_admin());
create policy "Follows are public" on public.follows for select using (true);
create policy "Users follow as themselves" on public.follows for insert with check (auth.uid() = follower_id);
create policy "Users unfollow as themselves" on public.follows for delete using (auth.uid() = follower_id);
create policy "Likes are public" on public.likes for select using (true);
create policy "Users like as themselves" on public.likes for insert with check (auth.uid() = user_id);
create policy "Users unlike as themselves" on public.likes for delete using (auth.uid() = user_id);
create policy "Comments are public" on public.comments for select using (true);
create policy "Users comment as themselves" on public.comments for insert with check (auth.uid() = author_id);
create policy "Authors delete their comments" on public.comments for delete using (auth.uid() = author_id);
create policy "Users view their bookmarks" on public.bookmarks for select using (auth.uid() = user_id);
create policy "Users manage their bookmarks" on public.bookmarks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Active stories are public" on public.stories for select using (expires_at > now());
create policy "Users create stories as themselves" on public.stories for insert with check (auth.uid() = author_id);
create policy "Authors delete their stories" on public.stories for delete using (auth.uid() = author_id);
create policy "Story views are visible to participants" on public.story_views for select using (
  auth.uid() = viewer_id or exists (select 1 from public.stories s where s.id = story_views.story_id and s.author_id = auth.uid())
);
create policy "Users create own story views" on public.story_views for insert with check (auth.uid() = viewer_id);
create policy "Story reactions are visible to participants" on public.story_reactions for select using (
  auth.uid() = user_id or exists (select 1 from public.stories s where s.id = story_reactions.story_id and s.author_id = auth.uid())
);
create policy "Users react as themselves" on public.story_reactions for insert with check (auth.uid() = user_id);
create policy "Users view own notifications" on public.notifications for select using (auth.uid() = recipient_id);
create policy "Users mark own notifications read" on public.notifications for update using (auth.uid() = recipient_id) with check (auth.uid() = recipient_id);
create policy "Users create notifications as actor" on public.notifications for insert with check (auth.uid() = actor_id);

create policy "Communities are public" on public.communities for select using (true);
create policy "Users create communities as themselves" on public.communities for insert with check (auth.uid() = creator_id);
create policy "Memberships are public" on public.community_members for select using (true);
create policy "Users join as regular members" on public.community_members for insert with check (auth.uid() = user_id and role = 'member');
create policy "Users leave as themselves" on public.community_members for delete using (auth.uid() = user_id and role = 'member');
create policy "Platform admins manage community roles" on public.community_members for update using (public.is_admin()) with check (public.is_admin());
create policy "Community posts are public" on public.community_posts for select using (true);
create policy "Members create community posts" on public.community_posts for insert with check (
  auth.uid() = author_id and exists (
    select 1 from public.community_members m where m.community_id = community_posts.community_id and m.user_id = auth.uid()
  )
);
create policy "Polls are public" on public.polls for select using (true);
create policy "Post authors create polls" on public.polls for insert with check (
  exists (select 1 from public.posts p where p.id = polls.post_id and p.author_id = auth.uid())
);
create policy "Poll votes are public" on public.poll_votes for select using (true);
create policy "Users vote as themselves" on public.poll_votes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Hashtags are public" on public.hashtags for select using (true);
create policy "Post hashtag links are public" on public.post_hashtags for select using (true);
create policy "Users submit reports" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "Users view their reports" on public.reports for select using (auth.uid() = reporter_id);
create policy "Platform admins review reports" on public.reports for select using (public.is_admin());
create policy "Platform admins resolve reports" on public.reports for update using (public.is_admin()) with check (public.is_admin());
create policy "Users manage their blocks" on public.blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create policy "Users view their own conversations" on public.conversations for select using (public.is_conversation_member(id));
create policy "Authenticated users create conversations" on public.conversations for insert with check (
  auth.uid() = created_by
);
create policy "Members see conversation participants" on public.conversation_members for select using (public.is_conversation_member(conversation_id));
create policy "Creators join their new conversations" on public.conversation_members for insert with check (
  auth.uid() = user_id and exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = auth.uid())
);
create policy "Users update own conversation membership" on public.conversation_members for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Conversation members view messages" on public.messages for select using (
  public.is_conversation_member(conversation_id)
);
create policy "Conversation members send messages" on public.messages for insert with check (
  auth.uid() = sender_id and public.is_conversation_member(conversation_id)
);
create policy "Admins can view admin roster" on public.admin_users for select using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 104857600, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime'])
on conflict (id) do nothing;
create policy "Public media can be read" on storage.objects for select using (bucket_id = 'media');
create policy "Authenticated users upload into own folder" on storage.objects for insert to authenticated with check (
  bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "Users update media in own folder" on storage.objects for update to authenticated using (
  bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
) with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
