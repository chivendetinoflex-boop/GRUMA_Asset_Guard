-- ENUMS
CREATE TYPE public.app_role AS ENUM ('system_admin','ict_admin','finance_officer','dept_manager','employee','auditor');
CREATE TYPE public.asset_status AS ENUM ('available','assigned','in_maintenance','under_repair','lost','disposed','written_off','retired');
CREATE TYPE public.asset_condition AS ENUM ('new','excellent','good','fair','poor','damaged');
CREATE TYPE public.depreciation_method AS ENUM ('straight_line','reducing_balance','none');
CREATE TYPE public.maintenance_status AS ENUM ('scheduled','in_progress','completed','overdue','cancelled');
CREATE TYPE public.repair_status AS ENUM ('reported','in_progress','completed','cancelled');
CREATE TYPE public.audit_result AS ENUM ('found','missing','damaged','wrong_location');

-- HELPERS
CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  employee_no TEXT,
  job_title TEXT,
  phone TEXT,
  department_id UUID,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_manager(_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
    AND role IN ('system_admin','ict_admin','finance_officer'));
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
    AND role IN ('system_admin','ict_admin'));
$$;

CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin(auth.uid()));
CREATE POLICY "profiles_delete_admin" ON public.profiles FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "user_roles_select_all" ON public.user_roles FOR SELECT TO authenticated USING (true);

-- First signup becomes system_admin, everyone else employee
CREATE OR REPLACE FUNCTION public.claim_initial_role()
RETURNS public.app_role LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID := auth.uid(); assigned public.app_role;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT role INTO assigned FROM public.user_roles WHERE user_id = uid LIMIT 1;
  IF assigned IS NOT NULL THEN RETURN assigned; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles) THEN assigned := 'system_admin';
  ELSE assigned := 'employee'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (uid, assigned) ON CONFLICT DO NOTHING;
  RETURN assigned;
END; $$;
REVOKE ALL ON FUNCTION public.claim_initial_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_initial_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_role(_user_id UUID, _role public.app_role)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'system_admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);
END; $$;
REVOKE ALL ON FUNCTION public.admin_set_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_role(UUID, public.app_role) TO authenticated;

-- REFERENCE DATA
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, description TEXT,
  manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, branch TEXT, address TEXT, city TEXT, country TEXT DEFAULT 'Zimbabwe',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.asset_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, description TEXT,
  default_useful_life INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE, contact_person TEXT, email TEXT, phone TEXT, address TEXT, notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_department_fk FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

-- ASSETS
CREATE SEQUENCE public.asset_tag_seq START 1001;
CREATE OR REPLACE FUNCTION public.next_asset_tag() RETURNS TEXT LANGUAGE sql VOLATILE SET search_path = public AS $$
  SELECT 'GRUMA-' || lpad(nextval('public.asset_tag_seq')::text, 6, '0');
$$;

CREATE TABLE public.assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag TEXT NOT NULL UNIQUE DEFAULT public.next_asset_tag(),
  name TEXT NOT NULL,
  category_id UUID REFERENCES public.asset_categories(id) ON DELETE SET NULL,
  brand TEXT, model TEXT, serial_number TEXT, manufacturer TEXT, barcode TEXT,
  purchase_date DATE, purchase_cost NUMERIC(14,2), currency TEXT NOT NULL DEFAULT 'USD',
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  warranty_expiry DATE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  custodian_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  condition public.asset_condition NOT NULL DEFAULT 'good',
  status public.asset_status NOT NULL DEFAULT 'available',
  useful_life_years INTEGER DEFAULT 5,
  depreciation_method public.depreciation_method NOT NULL DEFAULT 'straight_line',
  residual_value NUMERIC(14,2) DEFAULT 0,
  photo_url TEXT, invoice_url TEXT, notes TEXT,
  next_maintenance_date DATE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX assets_status_idx ON public.assets(status);
CREATE INDEX assets_category_idx ON public.assets(category_id);
CREATE INDEX assets_department_idx ON public.assets(department_id);
CREATE INDEX assets_location_idx ON public.assets(location_id);
CREATE INDEX assets_custodian_idx ON public.assets(custodian_id);
CREATE INDEX assets_search_idx ON public.assets USING gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(asset_tag,'') || ' ' || coalesce(serial_number,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(model,'')));
CREATE TRIGGER assets_updated_at BEFORE UPDATE ON public.assets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_return_date DATE, returned_date DATE,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  signature_data TEXT, notes TEXT, is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX assignments_asset_idx ON public.assignments(asset_id);

CREATE TABLE public.transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  from_employee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_employee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  from_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  to_department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  from_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  to_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT, notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX transfers_asset_idx ON public.transfers(asset_id);

CREATE TABLE public.maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  maintenance_type TEXT NOT NULL DEFAULT 'preventive',
  vendor TEXT, technician TEXT, cost NUMERIC(14,2) DEFAULT 0,
  service_date DATE NOT NULL DEFAULT CURRENT_DATE, next_maintenance_date DATE,
  status public.maintenance_status NOT NULL DEFAULT 'scheduled', notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX maintenance_asset_idx ON public.maintenance_records(asset_id);

CREATE TABLE public.repairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  fault_description TEXT NOT NULL,
  reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
  repair_company TEXT, repair_cost NUMERIC(14,2) DEFAULT 0,
  completion_date DATE, status public.repair_status NOT NULL DEFAULT 'reported', remarks TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX repairs_asset_idx ON public.repairs(asset_id);

CREATE TABLE public.asset_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  audit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  result public.audit_result NOT NULL DEFAULT 'found',
  expected_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  actual_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  audited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX asset_audits_asset_idx ON public.asset_audits(asset_id);

CREATE TABLE public.asset_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL DEFAULT 'other',
  title TEXT NOT NULL, file_path TEXT NOT NULL, file_size INTEGER, mime_type TEXT,
  expiry_date DATE, notes TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX asset_documents_asset_idx ON public.asset_documents(asset_id);

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, body TEXT, kind TEXT NOT NULL DEFAULT 'info',
  asset_id UUID REFERENCES public.assets(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, is_read);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name TEXT, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id UUID,
  asset_tag TEXT, old_value JSONB, new_value JSONB, ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON public.audit_logs(created_at DESC);

CREATE TABLE public.settings (
  key TEXT PRIMARY KEY, value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments, public.locations, public.asset_categories,
  public.suppliers, public.assets, public.assignments, public.transfers, public.maintenance_records,
  public.repairs, public.asset_audits, public.asset_documents, public.notifications, public.settings TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT USAGE ON SEQUENCE public.asset_tag_seq TO authenticated;
GRANT ALL ON public.departments, public.locations, public.asset_categories, public.suppliers,
  public.assets, public.assignments, public.transfers, public.maintenance_records, public.repairs,
  public.asset_audits, public.asset_documents, public.notifications, public.audit_logs, public.settings TO service_role;
GRANT ALL ON SEQUENCE public.asset_tag_seq TO service_role;

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Reference data: read all, write admins
CREATE POLICY "departments_read" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "departments_write" ON public.departments FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "locations_read" ON public.locations FOR SELECT TO authenticated USING (true);
CREATE POLICY "locations_write" ON public.locations FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "categories_read" ON public.asset_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "categories_write" ON public.asset_categories FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "suppliers_read" ON public.suppliers FOR SELECT TO authenticated USING (true);
CREATE POLICY "suppliers_write" ON public.suppliers FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "assets_read" ON public.assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "assets_insert" ON public.assets FOR INSERT TO authenticated WITH CHECK (public.is_manager(auth.uid()));
CREATE POLICY "assets_update" ON public.assets FOR UPDATE TO authenticated USING (public.is_manager(auth.uid()));
CREATE POLICY "assets_delete" ON public.assets FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "assignments_read" ON public.assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "assignments_write" ON public.assignments FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));
CREATE POLICY "transfers_read" ON public.transfers FOR SELECT TO authenticated USING (true);
CREATE POLICY "transfers_write" ON public.transfers FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));
CREATE POLICY "maintenance_read" ON public.maintenance_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "maintenance_write" ON public.maintenance_records FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));
CREATE POLICY "repairs_read" ON public.repairs FOR SELECT TO authenticated USING (true);
CREATE POLICY "repairs_write" ON public.repairs FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));

CREATE POLICY "audits_read" ON public.asset_audits FOR SELECT TO authenticated USING (true);
CREATE POLICY "audits_write" ON public.asset_audits FOR ALL TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'auditor'))
  WITH CHECK (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'auditor'));

CREATE POLICY "documents_read" ON public.asset_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "documents_write" ON public.asset_documents FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));

CREATE POLICY "notifications_own_read" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notifications_own_update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notifications_own_delete" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "notifications_insert" ON public.notifications FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "audit_logs_read" ON public.audit_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "settings_read" ON public.settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "settings_write" ON public.settings FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- SEED
INSERT INTO public.departments (name, code, description) VALUES
  ('Information & Communication Technology','ICT','Technology infrastructure and support'),
  ('Finance','FIN','Financial reporting and treasury'),
  ('Underwriting','UWR','Risk underwriting and pricing'),
  ('Claims','CLM','Claims handling and settlement'),
  ('Human Resources','HR','People and talent'),
  ('Internal Audit','AUD','Assurance and compliance');

INSERT INTO public.locations (name, branch, address, city) VALUES
  ('Head Office - 3rd Floor','Head Office','12 Borrowdale Road','Harare'),
  ('Head Office - Server Room','Head Office','12 Borrowdale Road','Harare'),
  ('Bulawayo Branch','Bulawayo','5 Fife Street','Bulawayo'),
  ('Mutare Branch','Mutare','8 Herbert Chitepo Street','Mutare');

INSERT INTO public.asset_categories (name, code, description, default_useful_life) VALUES
  ('Computers','COMP','Desktop workstations',4),
  ('Laptops','LAP','Portable computers',4),
  ('Printers','PRN','Printers and scanners',5),
  ('Furniture','FUR','Office furniture and fittings',10),
  ('Networking Equipment','NET','Switches, routers, firewalls',6),
  ('Servers','SRV','Physical and blade servers',6),
  ('Monitors','MON','Display units',5),
  ('Mobile Phones','MOB','Smartphones and tablets',3),
  ('Vehicles','VEH','Company motor vehicles',8),
  ('Office Equipment','OFE','General office equipment',7),
  ('Security Equipment','SEC','CCTV, access control',6),
  ('Other Assets','OTH','Uncategorised assets',5);

INSERT INTO public.suppliers (name, contact_person, email, phone, address) VALUES
  ('Axis Solutions','Tendai Moyo','sales@axissolutions.co.zw','+263 242 700 111','Harare'),
  ('TechZim Distributors','Rudo Chikafu','info@techzim.co.zw','+263 242 700 222','Harare'),
  ('OfficeMart Zimbabwe','Peter Ncube','orders@officemart.co.zw','+263 292 800 333','Bulawayo'),
  ('Croco Motors','Anesu Dube','fleet@crocomotors.co.zw','+263 242 700 444','Harare'),
  ('SecureNet Systems','Grace Banda','support@securenet.co.zw','+263 242 700 555','Harare');

INSERT INTO public.assets (name, category_id, brand, model, serial_number, manufacturer, purchase_date, purchase_cost, supplier_id, warranty_expiry, department_id, location_id, condition, status, useful_life_years, next_maintenance_date, notes)
SELECT v.name, c.id, v.brand, v.model, v.serial, v.manufacturer, v.pdate::date, v.cost, s.id, v.warranty::date, d.id, l.id, v.cond::public.asset_condition, v.status::public.asset_status, v.life, v.nextm::date, v.notes
FROM (VALUES
  ('Dell Latitude 5440 - Finance Manager','Laptops','Dell','Latitude 5440','DL5440-001','Dell Inc.','2024-03-12',1450.00,'Axis Solutions','2027-03-12','Finance','Head Office - 3rd Floor','excellent','assigned',4,'2026-09-01','Primary device for finance reporting'),
  ('Dell Latitude 5440 - Underwriting','Laptops','Dell','Latitude 5440','DL5440-002','Dell Inc.','2024-03-12',1450.00,'Axis Solutions','2027-03-12','Underwriting','Head Office - 3rd Floor','excellent','assigned',4,'2026-09-01',NULL),
  ('HP EliteBook 840 G10','Laptops','HP','EliteBook 840 G10','HPEB840-114','HP Inc.','2023-11-02',1620.00,'TechZim Distributors','2026-11-02','ICT','Head Office - 3rd Floor','good','available',4,'2026-08-20',NULL),
  ('HP LaserJet Pro M428fdw','Printers','HP','M428fdw','HPLJ428-77','HP Inc.','2022-06-18',540.00,'TechZim Distributors','2025-06-18','Claims','Head Office - 3rd Floor','good','in_maintenance',5,'2026-08-15','Toner replaced Jan 2026'),
  ('Dell PowerEdge R750 Server','Servers','Dell','PowerEdge R750','PER750-01','Dell Inc.','2023-01-25',12800.00,'Axis Solutions','2027-01-25','ICT','Head Office - Server Room','excellent','assigned',6,'2026-08-10','Primary virtualisation host'),
  ('Cisco Catalyst 9200 Switch','Networking Equipment','Cisco','C9200-48P','CSC9200-22','Cisco Systems','2023-01-25',4300.00,'Axis Solutions','2028-01-25','ICT','Head Office - Server Room','excellent','assigned',6,'2027-01-25',NULL),
  ('Fortinet FortiGate 100F Firewall','Networking Equipment','Fortinet','FortiGate 100F','FG100F-09','Fortinet','2023-04-04',5200.00,'SecureNet Systems','2026-04-04','ICT','Head Office - Server Room','good','assigned',6,'2026-10-04','Licence renewal due'),
  ('Dell 24" Monitor P2422H','Monitors','Dell','P2422H','DP2422-311','Dell Inc.','2024-02-09',210.00,'TechZim Distributors','2027-02-09','Finance','Head Office - 3rd Floor','good','assigned',5,NULL,NULL),
  ('Executive Desk - Oak','Furniture','Ergoline','Executive 1800','ERG-1800-04',NULL,'2021-08-30',680.00,'OfficeMart Zimbabwe',NULL,'Underwriting','Head Office - 3rd Floor','good','assigned',10,NULL,NULL),
  ('Boardroom Table 12-Seater','Furniture','Ergoline','Boardroom 12','ERG-BRD-01',NULL,'2021-08-30',1900.00,'OfficeMart Zimbabwe',NULL,'HR','Head Office - 3rd Floor','excellent','assigned',10,NULL,NULL),
  ('Toyota Hilux 2.8 GD-6','Vehicles','Toyota','Hilux GD-6','AEZ4471','Toyota','2022-05-16',48500.00,'Croco Motors','2025-05-16','Claims','Head Office - 3rd Floor','good','assigned',8,'2026-08-30','Service every 10 000 km'),
  ('Samsung Galaxy A55','Mobile Phones','Samsung','Galaxy A55','SGA55-902','Samsung','2025-01-14',330.00,'TechZim Distributors','2027-01-14','ICT','Head Office - 3rd Floor','new','available',3,NULL,NULL),
  ('Hikvision 8-Channel CCTV NVR','Security Equipment','Hikvision','DS-7608NI','HIK7608-05','Hikvision','2022-09-27',1250.00,'SecureNet Systems','2025-09-27','ICT','Head Office - Server Room','fair','under_repair',6,'2026-09-27','Channel 4 camera offline'),
  ('Lenovo ThinkCentre M70q','Computers','Lenovo','ThinkCentre M70q','LNM70Q-208','Lenovo','2020-07-21',760.00,'Axis Solutions','2023-07-21','Internal Audit','Bulawayo Branch','poor','retired',4,NULL,'Replaced, awaiting disposal approval')
) AS v(name,cat,brand,model,serial,manufacturer,pdate,cost,supp,warranty,dept,loc,cond,status,life,nextm,notes)
JOIN public.asset_categories c ON c.name = v.cat
LEFT JOIN public.suppliers s ON s.name = v.supp
LEFT JOIN public.departments d ON d.name = v.dept
LEFT JOIN public.locations l ON l.name = v.loc;

INSERT INTO public.maintenance_records (asset_id, maintenance_type, vendor, technician, cost, service_date, next_maintenance_date, status, notes)
SELECT a.id,'preventive','Axis Solutions','K. Mhere',180.00,'2026-02-10','2026-08-10','completed','Firmware and disk health check' FROM public.assets a WHERE a.serial_number='PER750-01';
INSERT INTO public.maintenance_records (asset_id, maintenance_type, vendor, technician, cost, service_date, next_maintenance_date, status, notes)
SELECT a.id,'service','Croco Motors','Workshop Bay 3',420.00,'2026-02-28','2026-08-30','completed','30 000 km service' FROM public.assets a WHERE a.serial_number='AEZ4471';
INSERT INTO public.maintenance_records (asset_id, maintenance_type, vendor, technician, cost, service_date, next_maintenance_date, status, notes)
SELECT a.id,'corrective','TechZim Distributors','B. Zulu',95.00,'2026-07-30','2026-08-15','in_progress','Fuser assembly inspection' FROM public.assets a WHERE a.serial_number='HPLJ428-77';

INSERT INTO public.repairs (asset_id, fault_description, reported_date, repair_company, repair_cost, status, remarks)
SELECT a.id,'Channel 4 camera feed intermittent; NVR port suspected faulty','2026-07-18','SecureNet Systems',260.00,'in_progress','Awaiting replacement board' FROM public.assets a WHERE a.serial_number='HIK7608-05';
INSERT INTO public.repairs (asset_id, fault_description, reported_date, repair_company, repair_cost, completion_date, status, remarks)
SELECT a.id,'Keyboard backlight failure','2026-05-04','TechZim Distributors',85.00,'2026-05-19','completed','Keyboard assembly replaced under warranty' FROM public.assets a WHERE a.serial_number='HPEB840-114';

INSERT INTO public.asset_audits (asset_id, audit_date, result, remarks)
SELECT a.id,'2026-06-30','found','Verified during half-year count' FROM public.assets a WHERE a.serial_number IN ('PER750-01','CSC9200-22','DL5440-001');
INSERT INTO public.asset_audits (asset_id, audit_date, result, remarks)
SELECT a.id,'2026-06-30','wrong_location','Found at Bulawayo Branch instead of Head Office' FROM public.assets a WHERE a.serial_number='LNM70Q-208';

INSERT INTO public.audit_logs (user_name, action, entity, entity_id, asset_tag, new_value)
SELECT 'System','created','asset',a.id,a.asset_tag,jsonb_build_object('name',a.name,'status',a.status) FROM public.assets a;

INSERT INTO public.settings (key, value) VALUES
  ('organisation','{"name":"GLOBAL Risk Underwriting Managers (Private) Limited","short_name":"GRUMA","currency":"USD","asset_tag_prefix":"GRUMA-"}'::jsonb),
  ('notifications','{"warranty_days_before":30,"maintenance_days_before":14}'::jsonb);