CREATE TABLE run (
 id uuid PRIMARY KEY, spec jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','cancelled','failed','succeeded')),
 summary jsonb, events jsonb, archive bytea,
 CHECK (state <> 'succeeded' OR (summary IS NOT NULL AND archive IS NOT NULL AND events IS NOT NULL))
);
CREATE TABLE job (
 run_id uuid PRIMARY KEY REFERENCES run(id), attempt integer NOT NULL DEFAULT 0,
 fencing_token bigint NOT NULL DEFAULT 0, lease_until timestamptz, ready_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX job_ready ON job(ready_at,lease_until);
CREATE INDEX run_history ON run(created_at DESC);
CREATE FUNCTION enqueue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO job(run_id) VALUES (NEW.id);
 RETURN NEW;
END $$;
CREATE TRIGGER new_job AFTER INSERT ON run FOR EACH ROW EXECUTE FUNCTION enqueue();
INSERT INTO run(id,spec) VALUES
 ('00000000-0000-0000-0000-000000000001','{"fee":2500}'),
 ('00000000-0000-0000-0000-000000000002','{"strategy":"hold"}'),
 ('00000000-0000-0000-0000-000000000003','{}');
