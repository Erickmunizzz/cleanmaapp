-- Test-only fixtures; do not run this file against a deployed database.
-- This fixture is invoked by a local harness that installs the prerequisite schema.
do $$
declare
  a uuid:='10000000-0000-0000-0000-000000000001'; b uuid:='10000000-0000-0000-0000-000000000002';
  c uuid:='10000000-0000-0000-0000-000000000003'; customer uuid:='10000000-0000-0000-0000-000000000004';
  other_customer uuid:='10000000-0000-0000-0000-000000000005'; first_move uuid:='10000000-0000-0000-0000-000000000006';
  shift uuid:='10000000-0000-0000-0000-000000000007'; branch_data jsonb;
begin
  perform public.cleanma_move_branch_stock(a,null,' soap ','Hand soap',10,first_move);
  perform public.cleanma_move_branch_stock(a,null,'SOAP','Hand soap',10,first_move);
  perform public.cleanma_move_branch_stock(a,b,'SOAP',null,4,shift);
  perform public.cleanma_move_branch_stock(a,b,'SOAP',null,4,shift);
  if (public.cleanma_branch_operations(a)#>>'{stock,0,quantity}')::int<>6 or
     (public.cleanma_branch_operations(b)#>>'{stock,0,quantity}')::int<>4 then raise exception 'stock balance incorrect'; end if;
  begin perform public.cleanma_move_branch_stock(a,b,'SOAP',null,8,gen_random_uuid()); raise exception 'overspend accepted';
  exception when check_violation then null; end;
  begin perform public.cleanma_move_branch_stock(a,c,'SOAP',null,2,gen_random_uuid()); raise exception 'cross-company transfer accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cleanma_move_branch_stock(a,b,'SOAP',null,1,shift); raise exception 'different payload reused request';
  exception when invalid_parameter_value then null; end;
  if (public.cleanma_branch_operations(a)#>>'{stock,0,quantity}')::int<>6 or
     (public.cleanma_branch_operations(b)#>>'{stock,0,quantity}')::int<>4 then raise exception 'failed moves changed stock'; end if;
  perform public.cleanma_record_branch_inspection(a,customer,'Reception',86,'Follow up on entrance.');
  begin perform public.cleanma_record_branch_inspection(a,other_customer,'Lobby',50,'Invalid'); raise exception 'cross-company customer accepted';
  exception when insufficient_privilege then null; end;
  if public.cleanma_set_branch_territory(a,' sw1a 1aa ',false)<>'SW1A' or
    public.cleanma_set_branch_territory(a,'SW1A',false)<>'SW1A' then raise exception 'postcode not canonical/idempotent'; end if;
  begin perform public.cleanma_set_branch_territory(b,'SW1A',false); raise exception 'district assigned twice';
  exception when unique_violation then null; end;
  begin perform public.cleanma_set_branch_territory(a,'invented',false); raise exception 'invalid postcode accepted';
  exception when invalid_parameter_value then null; end;
  branch_data:=public.cleanma_branch_operations(a);
  if branch_data#>>'{territories,0}'<>'SW1A' or (branch_data#>>'{inspections,0,score}')::int<>86 or
    jsonb_array_length(branch_data->'movements')<>2 then raise exception 'branch overview does not match writes'; end if;
  perform public.cleanma_set_branch_territory(b,'SW1A',true);
  if public.cleanma_branch_operations(a)#>>'{territories,0}'<>'SW1A' then raise exception 'owner removed district from wrong branch'; end if;
  perform public.cleanma_set_branch_territory(a,'SW1A',true);
  perform public.cleanma_set_branch_territory(b,'SW1A',false);
  if public.cleanma_branch_operations(b)#>>'{territories,0}'<>'SW1A' then raise exception 'district cannot be reassigned'; end if;
  if has_table_privilege('authenticated','private.cleanma_branch_stock','SELECT') or
     has_function_privilege('anon','public.cleanma_branch_operations(uuid)','EXECUTE') then raise exception 'unexpected direct grant'; end if;
  perform set_config('fixture.owner_allowed','false',true);
  begin perform public.cleanma_branch_operations(a); raise exception 'guest read accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.cleanma_move_branch_stock(a,null,'SOAP','Hand soap',4,gen_random_uuid()); raise exception 'guest write accepted';
  exception when insufficient_privilege then null; end;
end $$;
