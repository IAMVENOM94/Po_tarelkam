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
