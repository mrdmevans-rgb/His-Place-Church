-- Members can see the worship song list and listen along on YouTube.
-- The songs table stays leaders only (keys, notes and chord charts are for the team). Members get title, artist
-- and the YouTube link through member_songs(), nothing else.

alter table public.songs add column if not exists youtube_url text not null default '';
alter table public.songs drop constraint if exists songs_youtube_url_check;
alter table public.songs add constraint songs_youtube_url_check
  check (youtube_url = '' or youtube_url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$');

create or replace function public.member_songs()
returns table (id uuid, title text, artist text, youtube_url text)
language sql stable security definer set search_path = public as $$
  select s.id, s.title, s.artist, s.youtube_url
  from public.songs s
  where public.is_member()
  order by lower(s.title)
$$;
revoke all on function public.member_songs() from public, anon;
grant execute on function public.member_songs() to authenticated;

-- Videos for the songs already in the library, from each artist's own channel. Only fills in empty links.
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=ntgdY0XsjeA' where title = 'All Hail King Jesus' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=Lq4PXLxTuVU' where title = 'Come Jesus Come' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=bQY3RzSqufk' where title = 'Desert Song (Live)' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=VUx9z9jtmac' where title = 'Forever (Radio Version)' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=S26rhS9J5sw' where title = 'Gratitude' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=Yf6C0L_7-CA' where title = 'How Great Thou Art' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=ltSlkljPjp0' where title = 'Hungry' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=TxPyoSe5PJo' where title = 'I Know A Name' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=PcmqSfr1ENY' where title = 'I Speak Jesus' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=VcmA1QYqubg' where title = 'I Thank God' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=dQl4izxPeNU' where title = 'King of Kings' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=CFfQFwjfTPY' where title = 'Mighty Name of Jesus' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=W1jmqVU4RDo' where title = 'Mighty to Save' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=YimlLB1KeOM' where title = 'Praise The Lord (Live)' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=0A8almp_nCU' where title = 'Set a Fire' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=dhU-Omwg2rU' where title = 'Thank You Jesus for the Blood' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=SPiuDBlaF9k' where title = 'The Old Rugged Cross' and youtube_url = '';
update public.songs set youtube_url = 'https://www.youtube.com/watch?v=NntlxbJfmf4' where title = 'Waiting Here for You' and youtube_url = '';
