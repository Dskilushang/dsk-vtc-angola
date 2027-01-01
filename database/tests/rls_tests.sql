-- Tests PostgreSQL réels : isolation multi-opérateurs et journal immuable.
-- Le script est transactionnel : toutes les données de test sont annulées à la fin.
BEGIN;

DO $setup$
DECLARE
  tenant_a UUID;
  tenant_b UUID;
BEGIN
  SELECT id INTO tenant_a FROM tenants WHERE slug = 'luanda-move';
  INSERT INTO tenants (slug, name) VALUES ('rls-test-b', 'Opérateur B') RETURNING id INTO tenant_b;

  INSERT INTO users (tenant_id, role, phone, full_name)
  VALUES (tenant_a, 'PASSENGER', '+244911111111', 'Passager A');

  INSERT INTO users (tenant_id, role, phone, full_name)
  VALUES (tenant_b, 'PASSENGER', '+244922222222', 'Passager B');
END
$setup$;

SET LOCAL ROLE vtc_app;
SELECT set_config('app.current_tenant_id', (SELECT id::text FROM tenants WHERE slug = 'luanda-move'), true);

DO $checks$
DECLARE
  tenant_a UUID;
  tenant_b UUID;
  n INT;
  wallet_id UUID;
  user_id UUID;
  ok BOOLEAN;
BEGIN
  SELECT id INTO tenant_a FROM tenants WHERE slug = 'luanda-move';
  SELECT id INTO tenant_b FROM tenants WHERE slug = 'rls-test-b';

  SELECT count(*) INTO n FROM users WHERE tenant_id = tenant_b;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL T1 : fuite de lecture inter-opérateurs'; END IF;

  SELECT count(*) INTO n FROM users WHERE tenant_id = tenant_a;
  IF n < 1 THEN RAISE EXCEPTION 'FAIL T2 : opérateur ne voit pas ses propres utilisateurs'; END IF;

  PERFORM set_config('app.current_tenant_id', '', true);
  SELECT count(*) INTO n FROM users;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL T3 : accès autorisé sans contexte tenant'; END IF;
  PERFORM set_config('app.current_tenant_id', tenant_a::text, true);

  ok := false;
  BEGIN
    INSERT INTO users (tenant_id, role, phone, full_name)
    VALUES (tenant_b, 'PASSENGER', '+244933333333', 'Tentative inter-opérateur');
  EXCEPTION WHEN insufficient_privilege THEN
    ok := true;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'FAIL T4 : écriture inter-opérateurs non bloquée'; END IF;

  SELECT id INTO user_id FROM users WHERE tenant_id = tenant_a AND phone = '+244911111111';
  SELECT id INTO wallet_id FROM wallet_accounts WHERE tenant_id = tenant_a AND owner_type = 'TENANT';

  INSERT INTO wallet_ledger (tenant_id, wallet_id, entry_type, amount_aoa, balance_after_aoa)
  VALUES (tenant_a, wallet_id, 'ADJUSTMENT', 1, 1);

  ok := false;
  BEGIN
    UPDATE wallet_ledger SET amount_aoa = 2 WHERE tenant_id = tenant_a;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    ok := true;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'FAIL T5 : journal comptable modifiable'; END IF;

  SELECT NOT rolsuper AND NOT rolbypassrls INTO ok FROM pg_roles WHERE rolname = 'vtc_app';
  IF NOT ok THEN RAISE EXCEPTION 'FAIL T6 : rôle applicatif trop privilégié'; END IF;
END
$checks$;

RESET ROLE;

DO $schema_checks$
DECLARE
  n INT;
BEGIN
  SELECT count(*) INTO n
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'tenants'
    AND column_name IN ('platform_fee_percent', 'tenant_fee_percent');
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL T7 : anciens taux de commission encore présents'; END IF;

  SELECT count(*) INTO n FROM pg_proc WHERE proname = 'credit_platform_commission';
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL T8 : fonction de commission DSK encore présente'; END IF;

  SELECT count(*) INTO n FROM wallet_accounts WHERE owner_type = 'PLATFORM';
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL T9 : portefeuille plateforme encore présent'; END IF;
END
$schema_checks$;

ROLLBACK;
