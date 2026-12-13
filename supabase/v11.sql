-- v11: المدير يملك كل البراويز ويستطيع تفعيل أي منها.
create or replace function public.equip_frame(f text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if f <> 'basic' and public.my_role() is distinct from 'admin'
     and not exists (select 1 from public.user_frames where user_id = auth.uid() and frame_id = f) then
    raise exception 'frame not owned';
  end if;
  update public.profiles set equipped_frame = f where id = auth.uid();
end $$;
revoke all on function public.equip_frame(text) from public, anon;
grant execute on function public.equip_frame(text) to authenticated;
