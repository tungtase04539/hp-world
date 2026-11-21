-- SITE1 (21/11/2026): hộp "Góp ý tưởng" của trang /gop-y/.
-- Trang công khai gửi thẳng tới PostgREST của Supabase bằng khoá anon (POST /rest/v1/idea_box, Prefer: return=minimal).
-- Khoá anon CHỈ được thêm dòng: không đọc, không sửa, không xoá. Người đọc là chủ dự án qua tools/site1/read_ideas.mjs.
-- Chạy lại nhiều lần vẫn an toàn (idempotent). KHÔNG chạy tự động: điều phối áp dụng bằng tay trên cơ sở dữ liệu thật.

create table if not exists public.idea_box (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  category text not null,
  body text not null,
  nickname text,
  lang text,
  page text,
  ua_class text,
  ip_hash text
);

-- Ràng buộc đặt tên riêng để chạy lại được (add constraint không có "if not exists").
alter table public.idea_box drop constraint if exists idea_box_category_check;
alter table public.idea_box add constraint idea_box_category_check check (category in ('feature', 'bug', 'graphics', 'other'));
alter table public.idea_box drop constraint if exists idea_box_body_check;
alter table public.idea_box add constraint idea_box_body_check check (char_length(body) between 10 and 2000);
alter table public.idea_box drop constraint if exists idea_box_nickname_check;
alter table public.idea_box add constraint idea_box_nickname_check check (nickname is null or char_length(nickname) <= 40);
alter table public.idea_box drop constraint if exists idea_box_lang_check;
alter table public.idea_box add constraint idea_box_lang_check check (lang is null or lang in ('vi', 'en'));
alter table public.idea_box drop constraint if exists idea_box_page_check;
alter table public.idea_box add constraint idea_box_page_check check (page is null or char_length(page) <= 40);
alter table public.idea_box drop constraint if exists idea_box_ua_class_check;
alter table public.idea_box add constraint idea_box_ua_class_check check (ua_class is null or ua_class in ('phone', 'tablet', 'pc', 'other'));

create index if not exists idea_box_created_at_idx on public.idea_box (created_at desc);
create index if not exists idea_box_ip_hash_created_at_idx on public.idea_box (ip_hash, created_at desc);

-- Quyền: Supabase mặc định cấp ALL cho anon/authenticated trên bảng mới ở public ⇒ thu hồi hết rồi chỉ cấp INSERT
-- đúng các cột người gửi được điền (id, created_at, ip_hash do máy chủ đặt). Không SELECT ⇒ dùng Prefer: return=minimal.
revoke all on table public.idea_box from public;
revoke all on table public.idea_box from anon, authenticated;
revoke select, update, delete, truncate, references, trigger on table public.idea_box from anon, authenticated;
grant insert (category, body, nickname, lang, page, ua_class) on table public.idea_box to anon, authenticated;
revoke all on sequence public.idea_box_id_seq from anon, authenticated;
grant usage on sequence public.idea_box_id_seq to anon, authenticated;

alter table public.idea_box enable row level security;

drop policy if exists idea_box_insert on public.idea_box;
create policy idea_box_insert on public.idea_box
  for insert to anon, authenticated
  with check (
    category in ('feature', 'bug', 'graphics', 'other')
    and char_length(body) between 10 and 2000
    and (nickname is null or char_length(nickname) <= 40)
  );
-- Cố ý KHÔNG có policy select/update/delete: RLS bật mà không có policy ⇒ anon/authenticated không đọc/sửa/xoá được gì.
drop policy if exists idea_box_select on public.idea_box;
drop policy if exists idea_box_update on public.idea_box;
drop policy if exists idea_box_delete on public.idea_box;

-- Trước khi thêm: băm IP (không lưu IP thô), gỡ ký tự điều khiển, giới hạn tần suất.
create or replace function public.idea_box_before_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  headers json;
  ip text;
  per_ip integer;
  total integer;
begin
  begin
    headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    headers := null;
  end;
  ip := nullif(btrim(coalesce(headers ->> 'cf-connecting-ip', '')), '');
  if ip is null then
    ip := nullif(btrim(split_part(coalesce(headers ->> 'x-forwarded-for', ''), ',', 1)), '');
  end if;
  new.ip_hash := case when ip is null then null
    else encode(sha256(convert_to('phocang-idea-box-v1:' || lower(ip), 'UTF8')), 'hex') end;
  new.created_at := now();

  -- Giữ xuống dòng (\n) và tab; bỏ mọi ký tự điều khiển khác (kể cả \r) và DEL.
  new.body := btrim(regexp_replace(new.body, '[\x01-\x08\x0B-\x1F\x7F]', '', 'g'), E' \n\t');
  new.nickname := nullif(btrim(regexp_replace(coalesce(new.nickname, ''), '[\x01-\x1F\x7F]', '', 'g')), '');
  new.lang := nullif(left(regexp_replace(coalesce(new.lang, ''), '[\x01-\x1F\x7F]', '', 'g'), 8), '');
  new.page := nullif(left(regexp_replace(coalesce(new.page, ''), '[\x01-\x1F\x7F]', '', 'g'), 40), '');
  new.ua_class := nullif(left(regexp_replace(coalesce(new.ua_class, ''), '[\x01-\x1F\x7F]', '', 'g'), 16), '');

  -- PostgREST đổi SQLSTATE PTxyz thành mã HTTP xyz ⇒ trang nhận 429.
  if new.ip_hash is not null then
    select count(*) into per_ip from public.idea_box
      where ip_hash = new.ip_hash and created_at > now() - interval '1 hour';
    if per_ip >= 5 then
      raise exception using errcode = 'PT429', message = 'rate_limited';
    end if;
  end if;
  select count(*) into total from public.idea_box where created_at > now() - interval '1 hour';
  if total >= 300 then
    raise exception using errcode = 'PT429', message = 'rate_limited_global';
  end if;
  return new;
end;
$$;

revoke all on function public.idea_box_before_insert() from public;
revoke all on function public.idea_box_before_insert() from anon, authenticated;

drop trigger if exists idea_box_before_insert on public.idea_box;
create trigger idea_box_before_insert
  before insert on public.idea_box
  for each row execute function public.idea_box_before_insert();

-- PostgREST đọc lại lược đồ để thấy bảng mới ngay (Supabase thường tự làm; gọi thêm cho chắc).
notify pgrst, 'reload schema';
