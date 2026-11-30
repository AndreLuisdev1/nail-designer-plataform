begin;
select plan(2);

select pass('o pgTAP roda no Supabase local');
select has_schema('testes', 'o schema dos helpers de teste existe');

select * from finish();
rollback;
