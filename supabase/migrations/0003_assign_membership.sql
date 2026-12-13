-- Assign or renew a membership and record the offline payment in ONE transaction.
-- end_date is inclusive: a 30-day plan starting on the 1st ends on the 30th.
-- Passing p_amount = null skips the payment row (e.g. complimentary membership).

create function assign_membership(
  p_member uuid,
  p_plan uuid,
  p_start date,
  p_amount numeric default null,
  p_mode payment_mode default 'cash',
  p_receipt text default null,
  p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_plan membership_plans;
  v_membership uuid;
begin
  if not is_admin() then
    raise exception 'Only admins can assign memberships';
  end if;

  select * into v_plan from membership_plans where id = p_plan;
  if not found then
    raise exception 'Plan not found';
  end if;

  if not exists (select 1 from profiles where id = p_member) then
    raise exception 'Member not found';
  end if;

  insert into memberships (member_id, plan_id, plan_name, start_date, end_date, created_by)
  values (p_member, v_plan.id, v_plan.name, p_start, p_start + v_plan.duration_days - 1, auth.uid())
  returning id into v_membership;

  if p_amount is not null then
    insert into payments (member_id, membership_id, amount, mode, paid_on, receipt_no, note, recorded_by)
    values (
      p_member, v_membership, p_amount, p_mode,
      (now() at time zone 'Asia/Kolkata')::date,
      nullif(trim(p_receipt), ''), nullif(trim(p_note), ''), auth.uid()
    );
  end if;

  return v_membership;
end;
$$;

revoke execute on function assign_membership(uuid, uuid, date, numeric, payment_mode, text, text) from public, anon;
grant execute on function assign_membership(uuid, uuid, date, numeric, payment_mode, text, text) to authenticated;
