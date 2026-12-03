-- Demo ledger, row level security, and guards.
-- Money movement is allowed only through demo_transfer and demo_receive.

ALTER TABLE users ADD CONSTRAINT users_phone_format CHECK (phone ~ '^03[0-9]{9}$');
ALTER TABLE users ADD CONSTRAINT users_not_merchant CHECK (phone <> '03000000441');
ALTER TABLE contacts ADD CONSTRAINT contacts_phone_format CHECK (phone ~ '^03[0-9]{9}$');
ALTER TABLE accounts ADD CONSTRAINT accounts_balance_nonnegative CHECK (balance_paisa >= 0);
ALTER TABLE transactions ADD CONSTRAINT transactions_amount_positive CHECK (amount_paisa > 0);

CREATE OR REPLACE FUNCTION app_on(p_name text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT current_setting(p_name, true) = 'on';
$$;

CREATE OR REPLACE FUNCTION app_user() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '');
$$;

CREATE OR REPLACE FUNCTION demo_money(p_amount bigint) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT 'PKR ' || to_char((p_amount / 100)::numeric, 'FM999,999,999,999');
$$;

CREATE OR REPLACE FUNCTION demo_public_id() RETURNS text
LANGUAGE sql VOLATILE AS $$
  SELECT 'JR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

CREATE OR REPLACE FUNCTION guard_balance() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF app_on('app.bypass') OR app_on('app.ledger') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'direct balance updates are not allowed';
END;
$$;

CREATE TRIGGER accounts_balance_guard
BEFORE UPDATE OF balance_paisa ON accounts
FOR EACH ROW EXECUTE FUNCTION guard_balance();

CREATE OR REPLACE FUNCTION guard_user_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT app_on('app.bypass') THEN
    NEW.id := OLD.id;
    NEW.role := OLD.role;
    NEW.email := OLD.email;
    NEW.created_at := OLD.created_at;
    IF NOT app_on('app.allow_password_change') THEN
      NEW.password_hash := OLD.password_hash;
    END IF;
    IF NEW.active_account_id IS DISTINCT FROM OLD.active_account_id AND NEW.active_account_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM accounts WHERE id = NEW.active_account_id AND user_id = OLD.id
      ) THEN
        RAISE EXCEPTION 'invalid account selection';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_guard
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION guard_user_update();

CREATE OR REPLACE FUNCTION guard_notification_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF app_on('app.bypass') OR app_on('app.ledger') THEN
    RETURN NEW;
  END IF;
  NEW.id := OLD.id;
  NEW.user_id := OLD.user_id;
  NEW.title := OLD.title;
  NEW.body := OLD.body;
  NEW.kind := OLD.kind;
  NEW.href := OLD.href;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END;
$$;

CREATE TRIGGER notifications_guard
BEFORE UPDATE ON notifications
FOR EACH ROW EXECUTE FUNCTION guard_notification_update();

CREATE OR REPLACE FUNCTION guard_transaction_insert() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF app_on('app.bypass') OR app_on('app.ledger') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'direct transaction inserts are not allowed';
END;
$$;

CREATE TRIGGER transactions_insert_guard
BEFORE INSERT ON transactions
FOR EACH ROW EXECUTE FUNCTION guard_transaction_insert();

CREATE OR REPLACE FUNCTION demo_transfer(
  p_account_id uuid,
  p_amount bigint,
  p_phone text,
  p_note text,
  p_type text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_account accounts%ROWTYPE;
  v_sender_name text;
  v_sender_phone text;
  v_party_name text;
  v_saved_name text;
  v_directory_name text;
  v_recipient_id uuid;
  v_recipient_account accounts%ROWTYPE;
  v_public_id text;
  v_receive_id text;
  v_balance bigint;
  v_note text;
  v_type tx_type;
  v_amount_label text;
  v_reason text;
BEGIN
  BEGIN
    v_user_id := app_user()::uuid;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'not authenticated';
  END;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_type NOT IN ('SEND', 'WALLET') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_TYPE', 'message', 'Unknown transfer type.');
  END IF;
  v_type := p_type::tx_type;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 50000000000 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_AMOUNT', 'message', 'Enter a demo amount greater than zero.');
  END IF;
  IF p_phone IS NULL OR p_phone !~ '^03[0-9]{9}$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_PHONE', 'message', 'Enter a mobile number in the format 03XXXXXXXXX.');
  END IF;

  PERFORM set_config('app.ledger', 'on', true);
  v_note := left(COALESCE(p_note, ''), 120);
  v_amount_label := demo_money(p_amount);
  v_public_id := demo_public_id();

  SELECT full_name, phone INTO v_sender_name, v_sender_phone FROM users WHERE id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  IF p_phone = v_sender_phone THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SELF', 'message', 'You cannot send a demo transfer to your own number.');
  END IF;

  SELECT * INTO v_account FROM accounts WHERE id = p_account_id AND user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ACCOUNT', 'message', 'That demo account is not available.');
  END IF;

  SELECT name INTO v_saved_name FROM contacts WHERE user_id = v_user_id AND phone = p_phone;
  SELECT full_name INTO v_directory_name FROM users WHERE phone = p_phone AND id <> v_user_id;
  v_party_name := COALESCE(v_saved_name, v_directory_name, 'Unsaved recipient');

  IF p_phone = '03000000441' THEN
    v_party_name := 'Fictional Game Market';
    v_reason := 'DEMO ONLY. This fictional game-marketplace payment was declined. It imitates a checkout error you might see on a game platform such as Roblox. No real charge was created and no demo funds were deducted.';
    INSERT INTO transactions (
      public_id, user_id, account_id, type, status, amount_paisa, balance_after_paisa,
      counterparty_name, counterparty_phone, note, failure_reason
    ) VALUES (
      v_public_id, v_user_id, v_account.id, v_type, 'FAILED', p_amount, v_account.balance_paisa,
      v_party_name, p_phone, v_note, v_reason
    );
    INSERT INTO notifications (user_id, title, body, kind, href)
    VALUES (
      v_user_id,
      'Fictional payment declined',
      v_reason || ' Reference ' || v_public_id || '.',
      'ERROR',
      '/transactions/' || v_public_id
    );
    INSERT INTO audit_logs (user_id, action, detail)
    VALUES (v_user_id, 'TRANSFER_FAILED', v_public_id || ' fictional decline ' || v_amount_label);
    RETURN jsonb_build_object('ok', false, 'code', 'FICTIONAL_DECLINE', 'publicId', v_public_id, 'balancePaisa', v_account.balance_paisa::text, 'message', v_reason);
  END IF;

  IF v_account.balance_paisa < p_amount THEN
    v_reason := 'Insufficient demo balance. No funds were deducted.';
    INSERT INTO transactions (
      public_id, user_id, account_id, type, status, amount_paisa, balance_after_paisa,
      counterparty_name, counterparty_phone, note, failure_reason
    ) VALUES (
      v_public_id, v_user_id, v_account.id, v_type, 'FAILED', p_amount, v_account.balance_paisa,
      v_party_name, p_phone, v_note, v_reason
    );
    INSERT INTO notifications (user_id, title, body, kind, href)
    VALUES (
      v_user_id,
      'Transfer not completed',
      v_reason || ' ' || v_amount_label || ' to ' || v_party_name || ' was rejected. Reference ' || v_public_id || '.',
      'WARNING',
      '/transactions/' || v_public_id
    );
    INSERT INTO audit_logs (user_id, action, detail)
    VALUES (v_user_id, 'TRANSFER_FAILED', v_public_id || ' insufficient ' || v_amount_label);
    RETURN jsonb_build_object('ok', false, 'code', 'INSUFFICIENT_FUNDS', 'publicId', v_public_id, 'balancePaisa', v_account.balance_paisa::text, 'message', v_reason);
  END IF;

  v_balance := v_account.balance_paisa - p_amount;
  UPDATE accounts SET balance_paisa = v_balance WHERE id = v_account.id;

  INSERT INTO transactions (
    public_id, user_id, account_id, type, status, amount_paisa, balance_after_paisa,
    counterparty_name, counterparty_phone, note
  ) VALUES (
    v_public_id, v_user_id, v_account.id, v_type, 'SUCCESS', p_amount, v_balance,
    v_party_name, p_phone, v_note
  );
  INSERT INTO notifications (user_id, title, body, kind, href)
  VALUES (
    v_user_id,
    'Demo transfer sent',
    'Simulated transfer of ' || v_amount_label || ' to ' || v_party_name || ' was recorded. No real money moved. Reference ' || v_public_id || '.',
    'SUCCESS',
    '/transactions/' || v_public_id
  );
  INSERT INTO audit_logs (user_id, action, detail)
  VALUES (v_user_id, 'TRANSFER_SENT', v_public_id || ' ' || v_amount_label || ' to ' || p_phone);

  SELECT id INTO v_recipient_id FROM users WHERE phone = p_phone AND id <> v_user_id;
  IF v_recipient_id IS NOT NULL THEN
    SELECT * INTO v_recipient_account FROM accounts
    WHERE user_id = v_recipient_id AND kind = v_account.kind
    FOR UPDATE;
    IF NOT FOUND THEN
      SELECT * INTO v_recipient_account FROM accounts
      WHERE user_id = v_recipient_id AND kind = 'CURRENT'
      FOR UPDATE;
    END IF;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'recipient account missing';
    END IF;
    UPDATE accounts
    SET balance_paisa = balance_paisa + p_amount
    WHERE id = v_recipient_account.id;
    v_receive_id := demo_public_id();
    INSERT INTO transactions (
      public_id, user_id, account_id, type, status, amount_paisa, balance_after_paisa,
      counterparty_name, counterparty_phone, note
    ) VALUES (
      v_receive_id, v_recipient_id, v_recipient_account.id, 'RECEIVE', 'SUCCESS', p_amount,
      v_recipient_account.balance_paisa + p_amount, v_sender_name, v_sender_phone, v_note
    );
    INSERT INTO notifications (user_id, title, body, kind, href)
    VALUES (
      v_recipient_id,
      'Demo payment received',
      v_sender_name || ' sent you ' || v_amount_label || ' in the demo ledger. Reference ' || v_receive_id || '.',
      'SUCCESS',
      '/transactions/' || v_receive_id
    );
    INSERT INTO audit_logs (user_id, action, detail)
    VALUES (v_recipient_id, 'TRANSFER_RECEIVED', v_receive_id || ' ' || v_amount_label);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'code', 'OK',
    'publicId', v_public_id,
    'balancePaisa', v_balance::text,
    'message', 'Demo transfer of ' || v_amount_label || ' to ' || v_party_name || ' was recorded.'
  );
END;
$$;

CREATE OR REPLACE FUNCTION demo_receive(
  p_account_id uuid,
  p_amount bigint,
  p_name text,
  p_phone text,
  p_note text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_account accounts%ROWTYPE;
  v_public_id text;
  v_balance bigint;
  v_name text;
  v_note text;
  v_label text;
BEGIN
  BEGIN
    v_user_id := app_user()::uuid;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'not authenticated';
  END;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 100000000 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'LIMIT', 'message', 'Simulated incoming payments are limited to PKR 1,000,000 each.');
  END IF;
  IF p_phone IS NULL OR p_phone !~ '^03[0-9]{9}$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_PHONE', 'message', 'Enter a mobile number in the format 03XXXXXXXXX.');
  END IF;
  v_name := left(btrim(COALESCE(p_name, '')), 80);
  IF char_length(v_name) < 2 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_NAME', 'message', 'Enter the sender name.');
  END IF;

  PERFORM set_config('app.ledger', 'on', true);
  IF EXISTS (SELECT 1 FROM users WHERE phone = p_phone) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'USE_SEND',
      'message', 'That number belongs to a demo profile. Use Send money from that profile so both ledgers stay consistent.'
    );
  END IF;

  SELECT * INTO v_account FROM accounts WHERE id = p_account_id AND user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ACCOUNT', 'message', 'That demo account is not available.');
  END IF;

  v_note := left(COALESCE(p_note, ''), 120);
  v_label := demo_money(p_amount);
  v_public_id := demo_public_id();
  v_balance := v_account.balance_paisa + p_amount;
  UPDATE accounts SET balance_paisa = v_balance WHERE id = v_account.id;
  INSERT INTO transactions (
    public_id, user_id, account_id, type, status, amount_paisa, balance_after_paisa,
    counterparty_name, counterparty_phone, note
  ) VALUES (
    v_public_id, v_user_id, v_account.id, 'RECEIVE', 'SUCCESS', p_amount, v_balance,
    v_name, p_phone, v_note
  );
  INSERT INTO notifications (user_id, title, body, kind, href)
  VALUES (
    v_user_id,
    'Simulated payment received',
    v_label || ' from ' || v_name || ' was added to the demo ledger. This is not a real deposit. Reference ' || v_public_id || '.',
    'SUCCESS',
    '/transactions/' || v_public_id
  );
  INSERT INTO audit_logs (user_id, action, detail)
  VALUES (v_user_id, 'RECEIVE_SIMULATED', v_public_id || ' ' || v_label);
  RETURN jsonb_build_object('ok', true, 'code', 'OK', 'publicId', v_public_id, 'balancePaisa', v_balance::text, 'message', 'Simulated incoming payment of ' || v_label || ' was recorded.');
END;
$$;

CREATE OR REPLACE FUNCTION lookup_recipient(p_phone text) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_name text;
BEGIN
  BEGIN
    v_user_id := app_user()::uuid;
  EXCEPTION WHEN others THEN
    RETURN NULL;
  END;
  IF v_user_id IS NULL OR p_phone IS NULL OR p_phone !~ '^03[0-9]{9}$' THEN
    RETURN NULL;
  END IF;
  PERFORM set_config('app.ledger', 'on', true);
  SELECT name INTO v_name FROM contacts WHERE user_id = v_user_id AND phone = p_phone;
  IF FOUND THEN
    RETURN jsonb_build_object('name', v_name, 'source', 'saved');
  END IF;
  SELECT full_name INTO v_name FROM users WHERE phone = p_phone AND id <> v_user_id;
  IF FOUND THEN
    RETURN jsonb_build_object('name', v_name, 'source', 'directory');
  END IF;
  RETURN NULL;
END;
$$;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts FORCE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts FORCE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions FORCE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

CREATE POLICY users_select ON users FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR app_on('app.ledger')
  OR id::text = app_user()
  OR (
    NULLIF(current_setting('app.login_email', true), '') IS NOT NULL
    AND lower(email) = lower(current_setting('app.login_email', true))
  )
  OR id IN (
    SELECT s.user_id FROM sessions s
    WHERE s.token_hash = current_setting('app.session_hash', true)
      AND current_setting('app.session_hash', true) <> ''
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
  )
);
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (app_on('app.bypass'));
CREATE POLICY users_update ON users FOR UPDATE USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR id::text = app_user()
) WITH CHECK (
  app_on('app.bypass') OR app_on('app.admin_scope') OR id::text = app_user()
);
CREATE POLICY users_delete ON users FOR DELETE USING (app_on('app.bypass'));

CREATE POLICY accounts_select ON accounts FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR app_on('app.ledger')
  OR user_id::text = app_user()
  OR user_id IN (
    SELECT s.user_id FROM sessions s
    WHERE s.token_hash = current_setting('app.session_hash', true)
      AND current_setting('app.session_hash', true) <> ''
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
  )
);
CREATE POLICY accounts_insert ON accounts FOR INSERT WITH CHECK (app_on('app.bypass'));
CREATE POLICY accounts_update ON accounts FOR UPDATE USING (
  app_on('app.bypass') OR app_on('app.ledger') OR user_id::text = app_user()
) WITH CHECK (
  app_on('app.bypass') OR app_on('app.ledger') OR user_id::text = app_user()
);
CREATE POLICY accounts_delete ON accounts FOR DELETE USING (app_on('app.bypass'));

CREATE POLICY contacts_all ON contacts FOR ALL USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
) WITH CHECK (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
);

CREATE POLICY transactions_select ON transactions FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR app_on('app.ledger') OR user_id::text = app_user()
);
CREATE POLICY transactions_insert ON transactions FOR INSERT WITH CHECK (
  app_on('app.bypass') OR app_on('app.ledger')
);
CREATE POLICY transactions_delete ON transactions FOR DELETE USING (app_on('app.bypass'));

CREATE POLICY notifications_select ON notifications FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
);
CREATE POLICY notifications_insert ON notifications FOR INSERT WITH CHECK (
  app_on('app.bypass') OR app_on('app.ledger')
  OR (app_on('app.notify') AND user_id::text = app_user())
);
CREATE POLICY notifications_update ON notifications FOR UPDATE USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
) WITH CHECK (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
);
CREATE POLICY notifications_delete ON notifications FOR DELETE USING (app_on('app.bypass'));

CREATE POLICY sessions_select ON sessions FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope')
  OR user_id::text = app_user()
  OR (
    token_hash = current_setting('app.session_hash', true)
    AND current_setting('app.session_hash', true) <> ''
  )
);
CREATE POLICY sessions_insert ON sessions FOR INSERT WITH CHECK (
  app_on('app.bypass') OR user_id::text = app_user()
);
CREATE POLICY sessions_update ON sessions FOR UPDATE USING (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
  OR (token_hash = current_setting('app.session_hash', true) AND current_setting('app.session_hash', true) <> '')
) WITH CHECK (
  app_on('app.bypass') OR app_on('app.admin_scope') OR user_id::text = app_user()
  OR (token_hash = current_setting('app.session_hash', true) AND current_setting('app.session_hash', true) <> '')
);
CREATE POLICY sessions_delete ON sessions FOR DELETE USING (app_on('app.bypass'));

CREATE POLICY audit_select ON audit_logs FOR SELECT USING (
  app_on('app.bypass') OR app_on('app.admin_scope')
  OR user_id::text = app_user()
  OR (
    action = 'LOGIN_FAILED'
    AND detail = current_setting('app.login_email', true)
    AND current_setting('app.login_email', true) <> ''
  )
);
CREATE POLICY audit_insert ON audit_logs FOR INSERT WITH CHECK (
  app_on('app.bypass') OR app_on('app.ledger')
  OR (
    app_on('app.audit')
    AND (user_id IS NULL OR user_id::text = app_user())
  )
);
CREATE POLICY audit_delete ON audit_logs FOR DELETE USING (app_on('app.bypass'));
