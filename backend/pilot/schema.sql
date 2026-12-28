CREATE TABLE IF NOT EXISTS members (
 id serial PRIMARY KEY, login text UNIQUE NOT NULL, password_hash text NOT NULL,
 name text NOT NULL, role text NOT NULL CHECK(role IN ('staff','admin','owner','kitchen','service')),
 company text, office text, restaurant integer CHECK(restaurant BETWEEN 0 AND 2),
 allowance integer NOT NULL DEFAULT 400 CHECK (allowance BETWEEN 0 AND 100000),
 enabled boolean NOT NULL DEFAULT true,
 CHECK ((role IN ('staff','admin'))=(company IS NOT NULL)),
 CHECK ((role IN ('owner','kitchen'))=(restaurant IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY, member integer NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 expires bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS lunches (
 id serial PRIMARY KEY, employee integer NOT NULL REFERENCES members(id),
 company text NOT NULL, office text NOT NULL, date date NOT NULL,
 restaurant integer NOT NULL CHECK(restaurant BETWEEN 0 AND 2),
 lines jsonb NOT NULL,total integer NOT NULL CHECK(total>0),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','cooking','ready','delivered','cancelled')),
 created timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_lunch ON lunches(employee,date,restaurant) WHERE status!='cancelled';
CREATE TABLE IF NOT EXISTS events (
 id serial PRIMARY KEY, actor integer NOT NULL REFERENCES members(id),
 action text NOT NULL, target integer NOT NULL, created timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE lunches ADD COLUMN IF NOT EXISTS flow jsonb NOT NULL DEFAULT '{}';
ALTER TABLE lunches ADD COLUMN IF NOT EXISTS corporate integer;
UPDATE lunches SET corporate=total WHERE corporate IS NULL;
ALTER TABLE lunches ALTER COLUMN corporate SET NOT NULL;
ALTER TABLE lunches ADD COLUMN IF NOT EXISTS recipient text;
UPDATE lunches SET recipient=members.name FROM members WHERE lunches.employee=members.id AND recipient IS NULL;
CREATE INDEX IF NOT EXISTS delivery_key ON lunches(restaurant,date,company,office);
CREATE TABLE IF NOT EXISTS unavailable (
 restaurant integer NOT NULL, date date NOT NULL, dish integer NOT NULL,
 PRIMARY KEY(restaurant,date,dish)
);
ALTER TABLE members ADD COLUMN IF NOT EXISTS policy jsonb NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS demo_credit (
 company text NOT NULL, ref text NOT NULL, amount integer NOT NULL CHECK(amount>0),
 PRIMARY KEY(company,ref)
);
CREATE TABLE IF NOT EXISTS lunch_invites(
 origin integer REFERENCES lunches(id) ON DELETE CASCADE,
 colleague integer REFERENCES members(id),PRIMARY KEY(origin,colleague)
);
ALTER TABLE lunches ADD COLUMN IF NOT EXISTS party integer;
CREATE TABLE IF NOT EXISTS thresholds (
 restaurant integer, date date, amount integer NOT NULL CHECK(amount>=0), PRIMARY KEY(restaurant,date)
);

CREATE TABLE IF NOT EXISTS plant_operators (
 company text NOT NULL, office text NOT NULL,
 restaurant integer NOT NULL CHECK(restaurant BETWEEN 0 AND 2),
 PRIMARY KEY(company,office)
);
ALTER TABLE members ADD COLUMN IF NOT EXISTS personnel text;
CREATE UNIQUE INDEX IF NOT EXISTS unique_personnel ON members(company,personnel) WHERE personnel IS NOT NULL;
CREATE TABLE IF NOT EXISTS claims (
 lunch integer PRIMARY KEY REFERENCES lunches(id) ON DELETE CASCADE,
 reason text NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
 created timestamptz NOT NULL DEFAULT now(), resolved timestamptz
);

CREATE TABLE IF NOT EXISTS daily_menu (
 restaurant integer NOT NULL, date date NOT NULL,
 entries jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
 PRIMARY KEY (restaurant,date)
);
ALTER TABLE lunches ADD COLUMN IF NOT EXISTS pickup text;
CREATE INDEX IF NOT EXISTS due_orders ON lunches(date) WHERE status='new';
CREATE TABLE IF NOT EXISTS kitchen_handoffs (
 lunch integer PRIMARY KEY REFERENCES lunches(id) ON DELETE CASCADE,
 transferred timestamptz NOT NULL DEFAULT now()
);
