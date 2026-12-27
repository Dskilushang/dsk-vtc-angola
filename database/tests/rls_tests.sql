-- Tests d'intégration : isolation RLS, portefeuille plateforme, journal immuable, contraintes.
CREATE OR REPLACE FUNCTION public.t_check(ok boolean, label text) RETURNS void AS $f$
BEGIN
    IF ok THEN
        RAISE NOTICE 'PASS  %', label;
    ELSE
        RAISE EXCEPTION 'FAIL  %', label;
    END IF;
END
$f$ LANGUAGE plpgsql;

DO $t$
DECLARE
    lz UUID; tb UUID; plat UUID;
    pax_a UUID; pax_b UUID; drv UUID; cat_a UUID; ride_a UUID;
    n INT; ok BOOLEAN; bal NUMERIC; wd UUID; wt UUID; wp UUID;
BEGIN
    -- ===== Mise en place (superutilisateur) =====
    SELECT id INTO lz FROM tenants WHERE slug = 'luanda-move';
    SELECT id INTO plat FROM tenants WHERE slug = 'platform';
    INSERT INTO tenants (slug, name) VALUES ('proprio-b', 'Proprio B') RETURNING id INTO tb;

    INSERT INTO users (tenant_id, role, phone, full_name) VALUES (lz, 'PASSENGER', '+244911111111', 'Passager A') RETURNING id INTO pax_a;
    INSERT INTO users (tenant_id, role, phone, full_name) VALUES (tb, 'PASSENGER', '+244922222222', 'Passager B') RETURNING id INTO pax_b;
    INSERT INTO users (tenant_id, role, phone, full_name) VALUES (lz, 'DRIVER', '+244933333333', 'Chauffeur A') RETURNING id INTO drv;
    INSERT INTO driver_profiles (user_id, tenant_id, bi_number, license_number, kyc_status) VALUES (drv, lz, 'BI1', 'CARTA1', 'APPROVED');

    SELECT id INTO cat_a FROM vehicle_categories WHERE tenant_id = lz AND code = 'ECONOMICO';
    INSERT INTO rides (tenant_id, passenger_id, driver_id, category_id, status, pickup_address, dropoff_address,
                       pickup_location, dropoff_location, estimated_distance_km, estimated_duration_min,
                       recommended_fare_aoa, offered_fare_aoa, final_fare_aoa, payment_method)
    VALUES (lz, pax_a, drv, cat_a, 'COMPLETED', 'Maianga', 'Talatona', 'POINT(13.23 -8.83)', 'POINT(13.18 -8.92)',
            5, 12, 3350, 3350, 3300, 'CASH')
    RETURNING id INTO ride_a;

    INSERT INTO wallet_accounts (tenant_id, owner_type, owner_user_id, balance_aoa) VALUES (lz, 'DRIVER', drv, 8450) RETURNING id INTO wd;
    SELECT id INTO wt FROM wallet_accounts WHERE tenant_id = lz AND owner_type = 'TENANT';
    SELECT id INTO wp FROM wallet_accounts WHERE owner_type = 'PLATFORM';

    -- ===== Tests en tant que vtc_app (comme l'API) =====
    EXECUTE 'SET ROLE vtc_app';

    -- T1 : Proprio A ne voit pas les utilisateurs du Proprio B
    PERFORM set_config('app.current_tenant_id', lz::text, false);
    SELECT count(*) INTO n FROM users WHERE tenant_id = tb;
    PERFORM t_check(n = 0, 'T1 isolation lecture : Proprio A ne voit pas les utilisateurs de B');

    -- T2 : contrôle : Proprio A voit bien ses propres utilisateurs
    SELECT count(*) INTO n FROM users WHERE tenant_id = lz;
    PERFORM t_check(n >= 2, 'T2 contexte valide : Proprio A voit ses utilisateurs');

    -- T3 : sans contexte, rien n'est visible (échec fermé)
    PERFORM set_config('app.current_tenant_id', '', false);
    SELECT count(*) INTO n FROM users;
    PERFORM t_check(n = 0, 'T3 sans contexte tenant : aucune ligne visible');

    -- T4 : Proprio A ne peut pas écrire une ligne au nom du Proprio B
    PERFORM set_config('app.current_tenant_id', lz::text, false);
    ok := false;
    BEGIN
        INSERT INTO users (tenant_id, role, phone, full_name) VALUES (tb, 'PASSENGER', '+244944444444', 'Intrus');
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T4 écriture inter-Proprios refusée (WITH CHECK)');

    -- T5 : le portefeuille de la plateforme est invisible pour un Proprio
    SELECT count(*) INTO n FROM wallet_accounts WHERE owner_type = 'PLATFORM';
    PERFORM t_check(n = 0, 'T5 portefeuille plateforme invisible pour un Proprio');

    -- T6 : mise à jour directe du solde plateforme : aucune ligne touchée
    UPDATE wallet_accounts SET balance_aoa = 999999 WHERE id = wp;
    GET DIAGNOSTICS n = ROW_COUNT;
    PERFORM t_check(n = 0, 'T6 UPDATE direct du solde plateforme impossible');

    -- T7 : la fonction dédiée crédite l'Éditeur (course du Proprio A)
    SELECT credit_platform_commission(lz, ride_a, 165) INTO bal;
    PERFORM t_check(bal = 165, 'T7 credit_platform_commission crédite 165 Kz');

    -- T8 : la fonction refuse une course qui n'appartient pas au Proprio demandeur
    ok := false;
    BEGIN
        PERFORM credit_platform_commission(tb, ride_a, 165);
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T8 fonction refuse une course hors périmètre');

    -- T9 : la fonction refuse un montant négatif
    ok := false;
    BEGIN
        PERFORM credit_platform_commission(lz, ride_a, -10);
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T9 fonction refuse un montant négatif');

    -- T10 : le portefeuille du chauffeur est visible et modifiable dans son Proprio
    UPDATE wallet_accounts SET balance_aoa = balance_aoa - 0 WHERE id = wd;
    GET DIAGNOSTICS n = ROW_COUNT;
    PERFORM t_check(n = 1, 'T10 portefeuille chauffeur accessible dans son Proprio');

    -- T11 : journal immuable pour l'API (droit UPDATE/DELETE retiré)
    ok := false;
    BEGIN
        UPDATE wallet_ledger SET amount_aoa = 0;
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T11 UPDATE sur wallet_ledger refusé pour vtc_app');

    -- T12 : refresh tokens isolés par Proprio
    INSERT INTO refresh_tokens (tenant_id, user_id, token_hash, expires_at)
        VALUES (lz, pax_a, repeat('a', 64), NOW() + INTERVAL '30 days');
    PERFORM set_config('app.current_tenant_id', tb::text, false);
    SELECT count(*) INTO n FROM refresh_tokens;
    PERFORM t_check(n = 0, 'T12 refresh tokens du Proprio A invisibles pour B');

    -- ===== Tests en superutilisateur (rôle normal de la base) =====
    EXECUTE 'RESET ROLE';

    -- T13 : le journal refuse UPDATE et DELETE, même pour le superutilisateur (trigger)
    ok := false;
    BEGIN
        UPDATE wallet_ledger SET amount_aoa = 0;
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T13 trigger : UPDATE sur wallet_ledger refusé');
    ok := false;
    BEGIN
        DELETE FROM wallet_ledger;
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T13 trigger : DELETE sur wallet_ledger refusé');

    -- T14 : solde plateforme réellement crédité une seule fois, par la fonction
    SELECT balance_aoa INTO bal FROM wallet_accounts WHERE id = wp;
    PERFORM t_check(bal = 165, 'T14 solde plateforme = 165 Kz après la fonction');

    -- T15 : numéro non normalisé refusé par la base
    ok := false;
    BEGIN
        INSERT INTO users (tenant_id, role, phone, full_name) VALUES (lz, 'PASSENGER', '+244 912 345 678', 'X');
    EXCEPTION WHEN others THEN ok := true;
    END;
    PERFORM t_check(ok, 'T15 numéro avec espaces refusé (E.164 strict)');

    -- T16 : une seule commission par course et par type (index unique)
    ok := false;
    BEGIN
        INSERT INTO wallet_ledger (tenant_id, wallet_id, ride_id, entry_type, amount_aoa, balance_after_aoa)
        VALUES (lz, wd, ride_a, 'DRIVER_COMMISSION_DEBIT', -495, 0);
        INSERT INTO wallet_ledger (tenant_id, wallet_id, ride_id, entry_type, amount_aoa, balance_after_aoa)
        VALUES (lz, wd, ride_a, 'DRIVER_COMMISSION_DEBIT', -495, 0);
    EXCEPTION WHEN unique_violation THEN ok := true;
    END;
    PERFORM t_check(ok, 'T16 double commission sur une même course refusée');

    -- T17 : rôle de l'API sans privilège dangereux
    SELECT NOT rolsuper AND NOT rolbypassrls INTO ok FROM pg_roles WHERE rolname = 'vtc_app';
    PERFORM t_check(ok, 'T17 vtc_app : ni superutilisateur ni BYPASSRLS');

    -- T18 : le rôle de la fonction contourne le RLS, mais n'est pas connectable
    SELECT rolbypassrls AND NOT rolcanlogin INTO ok FROM pg_roles WHERE rolname = 'vtc_settlement';
    PERFORM t_check(ok, 'T18 vtc_settlement : BYPASSRLS, sans connexion');

    RAISE NOTICE '--- tous les tests SQL sont passés ---';
    RAISE EXCEPTION 'ROLLBACK_TEST' USING ERRCODE = 'P0001';
END
$t$;
