CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TABLE DES PROPRIOS (TENANTS)
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug VARCHAR(60) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'TRIAL', 'PLATFORM')),
    currency VARCHAR(5) NOT NULL DEFAULT 'AOA',
    default_locale VARCHAR(10) NOT NULL DEFAULT 'pt-AO',
    platform_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 5.00,
    tenant_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    branding_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    features_json JSONB NOT NULL DEFAULT '{"priceNegotiation": true, "femaleDriverFilter": true, "interprovincial": true}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. UTILISATEURS
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role VARCHAR(25) NOT NULL CHECK (role IN ('PASSENGER', 'DRIVER', 'DISPATCHER', 'TENANT_ADMIN', 'SUPER_ADMIN')),
    phone VARCHAR(25) NOT NULL CHECK (phone ~ '^\+2449[0-9]{8}$'),
    full_name VARCHAR(120) NOT NULL,
    gender VARCHAR(10) CHECK (gender IN ('M', 'F', 'OTHER')),
    rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, phone, role)
);

-- 3. CATÉGORIES DE TRANSPORT (KUPAPATA, ECONOMICO, VAN, INTERPROVINCIAL)
CREATE TABLE vehicle_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name_pt VARCHAR(80) NOT NULL,
    is_interprovincial BOOLEAN NOT NULL DEFAULT FALSE,
    base_fare_aoa NUMERIC(12,2) NOT NULL,
    per_km_aoa NUMERIC(12,2) NOT NULL,
    per_min_aoa NUMERIC(12,2) NOT NULL,
    min_fare_aoa NUMERIC(12,2) NOT NULL,
    max_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 20.00,
    search_radius_meters INT NOT NULL DEFAULT 3000,
    UNIQUE (tenant_id, code)
);

-- 4. PROFILS CHAUFFEURS (KYC ANGOLA) & VÉHICULES
CREATE TABLE driver_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    bi_number VARCHAR(40) NOT NULL,
    license_number VARCHAR(40) NOT NULL,
    kyc_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (kyc_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    documents_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_online BOOLEAN NOT NULL DEFAULT FALSE,
    is_busy BOOLEAN NOT NULL DEFAULT FALSE,
    min_wallet_required_aoa NUMERIC(12,2) NOT NULL DEFAULT 1000.00
);

CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES driver_profiles(user_id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES vehicle_categories(id),
    plate_number VARCHAR(25) NOT NULL,
    brand_model VARCHAR(80) NOT NULL,
    color VARCHAR(30) NOT NULL,
    seats INT NOT NULL DEFAULT 4,
    UNIQUE (tenant_id, plate_number)
);

-- 5. ZONES TARIFAIRES & PROVINCES
CREATE TABLE pricing_zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    province_name VARCHAR(60) NOT NULL,
    zone_name VARCHAR(80) NOT NULL,
    boundary GEOGRAPHY(POLYGON, 4326),
    surge_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00
);

-- 6. COURSES
CREATE TABLE rides (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    passenger_id UUID NOT NULL REFERENCES users(id),
    driver_id UUID REFERENCES users(id),
    category_id UUID NOT NULL REFERENCES vehicle_categories(id),
    status VARCHAR(25) NOT NULL DEFAULT 'REQUESTED'
        CHECK (status IN ('REQUESTED', 'BIDDING', 'ACCEPTED', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    pickup_address TEXT NOT NULL,
    dropoff_address TEXT NOT NULL,
    pickup_location GEOGRAPHY(POINT, 4326) NOT NULL,
    dropoff_location GEOGRAPHY(POINT, 4326) NOT NULL,
    estimated_distance_km NUMERIC(8,2) NOT NULL,
    estimated_duration_min INT NOT NULL,
    recommended_fare_aoa NUMERIC(12,2) NOT NULL,
    offered_fare_aoa NUMERIC(12,2) NOT NULL,
    final_fare_aoa NUMERIC(12,2),
    payment_method VARCHAR(25) NOT NULL CHECK (payment_method IN ('CASH', 'MULTICAIXA_EXPRESS', 'UNITEL_MONEY', 'WALLET')),
    female_driver_only BOOLEAN NOT NULL DEFAULT FALSE,
    scheduled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_rides_tenant_status ON rides(tenant_id, status);
CREATE INDEX idx_rides_pickup_geo ON rides USING GIST(pickup_location);

-- 7. NÉGOCIATION DE PRIX (TYPE INDRIVER)
CREATE TABLE ride_bids (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES users(id),
    bid_amount_aoa NUMERIC(12,2) NOT NULL,
    eta_minutes INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. PORTEFEUILLES & JOURNAL COMPTABLE (COMMISSIONS CASH)
CREATE TABLE wallet_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    owner_type VARCHAR(20) NOT NULL CHECK (owner_type IN ('DRIVER', 'PASSENGER', 'TENANT', 'PLATFORM')),
    owner_user_id UUID REFERENCES users(id),
    balance_aoa NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wallet_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    wallet_id UUID NOT NULL REFERENCES wallet_accounts(id),
    ride_id UUID REFERENCES rides(id),
    entry_type VARCHAR(30) NOT NULL CHECK (entry_type IN ('TOPUP_MULTICAIXA', 'DRIVER_COMMISSION_DEBIT', 'PLATFORM_COMMISSION', 'TENANT_COMMISSION', 'RIDE_PAYOUT', 'ADJUSTMENT')),
    amount_aoa NUMERIC(14,2) NOT NULL,
    balance_after_aoa NUMERIC(14,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. AUDIT SÉCURITÉ
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    actor_user_id UUID,
    action VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. SESSIONS (REFRESH TOKENS, stockés hachés, rotation et révocation)
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- IDEMPOTENCE DU RÈGLEMENT : une seule commission par course et par type
CREATE UNIQUE INDEX uq_ledger_ride_entry ON wallet_ledger (ride_id, entry_type) WHERE ride_id IS NOT NULL;

-- JOURNAL IMMUABLE : toute modification ou suppression est refusée (CCT Module 8)
CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'wallet_ledger est immuable : UPDATE et DELETE interdits';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ledger_immutable
    BEFORE UPDATE OR DELETE ON wallet_ledger
    FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

-- ISOLATION MULTI-TENANT PAR ROW-LEVEL SECURITY (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE ride_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_users ON users USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_categories ON vehicle_categories USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_drivers ON driver_profiles USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_vehicles ON vehicles USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_rides ON rides USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_bids ON ride_bids USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_wallets ON wallet_accounts USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_ledger ON wallet_ledger USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Tables qui étaient sans RLS
ALTER TABLE pricing_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_zones ON pricing_zones USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_audit ON audit_logs USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY tenant_isolation_refresh ON refresh_tokens USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- FORCE : la politique s'applique aussi au propriétaire des tables (ex: vtc_admin)
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE vehicle_categories FORCE ROW LEVEL SECURITY;
ALTER TABLE driver_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE vehicles FORCE ROW LEVEL SECURITY;
ALTER TABLE rides FORCE ROW LEVEL SECURITY;
ALTER TABLE ride_bids FORCE ROW LEVEL SECURITY;
ALTER TABLE wallet_accounts FORCE ROW LEVEL SECURITY;
ALTER TABLE wallet_ledger FORCE ROW LEVEL SECURITY;
ALTER TABLE pricing_zones FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;

-- PORTEFEUILLE DE LA PLATEFORME
-- Le solde de l'Éditeur n'est modifiable QUE par la fonction credit_platform_commission.
-- vtc_settlement : propriétaire de la fonction, contourne le RLS, aucune connexion possible.
-- vtc_app        : rôle utilisé par l'API, sans BYPASSRLS, sans superutilisateur.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vtc_settlement') THEN
        CREATE ROLE vtc_settlement NOLOGIN BYPASSRLS;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vtc_app') THEN
        CREATE ROLE vtc_app NOLOGIN;
    END IF;
END
$$;

GRANT SELECT ON rides TO vtc_settlement;
GRANT SELECT, UPDATE ON wallet_accounts TO vtc_settlement;
GRANT SELECT, INSERT ON wallet_ledger TO vtc_settlement;

CREATE OR REPLACE FUNCTION credit_platform_commission(p_tenant_id UUID, p_ride_id UUID, p_amount_aoa NUMERIC)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_ride_tenant UUID;
    v_wallet_id UUID;
    v_wallet_tenant UUID;
    v_count INT;
    v_balance NUMERIC;
BEGIN
    IF p_amount_aoa IS NULL OR p_amount_aoa < 0 THEN
        RAISE EXCEPTION 'Montant de commission invalide';
    END IF;

    -- La course doit appartenir au Proprio qui demande le règlement.
    SELECT tenant_id INTO v_ride_tenant FROM rides WHERE id = p_ride_id;
    IF v_ride_tenant IS DISTINCT FROM p_tenant_id THEN
        RAISE EXCEPTION 'Course hors du périmètre du Proprio';
    END IF;

    SELECT COUNT(*) INTO v_count FROM wallet_accounts WHERE owner_type = 'PLATFORM';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'Portefeuille plateforme absent ou en double';
    END IF;

    SELECT id, tenant_id INTO v_wallet_id, v_wallet_tenant
      FROM wallet_accounts WHERE owner_type = 'PLATFORM';
    PERFORM 1 FROM wallet_accounts WHERE id = v_wallet_id FOR UPDATE;

    UPDATE wallet_accounts
       SET balance_aoa = balance_aoa + p_amount_aoa, updated_at = NOW()
     WHERE id = v_wallet_id
    RETURNING balance_aoa INTO v_balance;

    INSERT INTO wallet_ledger (tenant_id, wallet_id, ride_id, entry_type, amount_aoa, balance_after_aoa)
    VALUES (v_wallet_tenant, v_wallet_id, p_ride_id, 'PLATFORM_COMMISSION', p_amount_aoa, v_balance);

    RETURN v_balance;
END;
$$;

ALTER FUNCTION credit_platform_commission(UUID, UUID, NUMERIC) OWNER TO vtc_settlement;
REVOKE ALL ON FUNCTION credit_platform_commission(UUID, UUID, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION credit_platform_commission(UUID, UUID, NUMERIC) TO vtc_app;

-- DONNÉES DE DÉPART LUANDA
WITH demo_tenant AS (
    INSERT INTO tenants (slug, name, platform_fee_percent, tenant_fee_percent, branding_json)
    VALUES ('luanda-move', 'Luanda Move Demo', 5.00, 10.00, '{"primaryColor": "#E11D48", "city": "Luanda"}'::jsonb)
    RETURNING id
)
INSERT INTO vehicle_categories (tenant_id, code, name_pt, is_interprovincial, base_fare_aoa, per_km_aoa, per_min_aoa, min_fare_aoa, search_radius_meters)
SELECT id, 'KUPAPATA', 'Kupapata (Moto)', FALSE, 400, 220, 25, 800, 2500 FROM demo_tenant
UNION ALL
SELECT id, 'ECONOMICO', 'Económico (4 Lugares)', FALSE, 900, 380, 45, 1800, 4000 FROM demo_tenant
UNION ALL
SELECT id, 'CONFORTO', 'Conforto (AC)', FALSE, 1400, 520, 60, 2800, 5000 FROM demo_tenant
UNION ALL
SELECT id, 'VAN_7L', 'Carrinha Familiar (7 Lugares)', FALSE, 2200, 750, 80, 4500, 7000 FROM demo_tenant
UNION ALL
SELECT id, 'INTERPROVINCIAL', 'Viagem Interprovincial', TRUE, 5000, 320, 0, 25000, 25000 FROM demo_tenant;

-- Portefeuille du Proprio de démonstration (la commission du Proprio y est créditée).
INSERT INTO wallet_accounts (tenant_id, owner_type)
SELECT id, 'TENANT' FROM tenants WHERE slug = 'luanda-move';

-- Tenant technique « plateforme » : porte le portefeuille de l'Éditeur.
-- Statut PLATFORM : aucune connexion d'utilisateur n'y est acceptée.
INSERT INTO tenants (slug, name, status, platform_fee_percent, tenant_fee_percent)
VALUES ('platform', 'Éditeur — Plateforme', 'PLATFORM', 0, 0);

INSERT INTO wallet_accounts (tenant_id, owner_type)
SELECT id, 'PLATFORM' FROM tenants WHERE slug = 'platform';

-- Droits de l'API : pas de suppression ni de modification du journal (le trigger le garantit aussi).
GRANT USAGE ON SCHEMA public TO vtc_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vtc_app;
REVOKE UPDATE, DELETE ON wallet_ledger FROM vtc_app;
