"""Password hashing (scrypt), server-side sessions, and a login throttle."""
import hashlib, hmac, secrets, time

SESSION_DAYS = 14
_P = dict(n=2 ** 14, r=8, p=1, dklen=32)


def hash_password(pw):
    salt = secrets.token_bytes(16)
    return f"scrypt${salt.hex()}${hashlib.scrypt(pw.encode(), salt=salt, **_P).hex()}"


def verify_password(pw, stored):
    try:
        _, salt, h = stored.split("$")
        calc = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), **_P).hex()
        return hmac.compare_digest(calc, h)
    except Exception:
        return False


def _digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db, user_id):
    token = secrets.token_urlsafe(32)  # only its hash is stored
    db.exec("INSERT INTO sessions VALUES (?,?,?)", (_digest(token), user_id, time.time() + SESSION_DAYS * 86400))
    return token


def user_for_token(db, token):
    row = db.one("SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id "
                 "WHERE s.token_hash = ? AND s.expires > ?", (_digest(token), time.time()))
    return dict(row) if row else None


def end_session(db, token):
    db.exec("DELETE FROM sessions WHERE token_hash = ?", (_digest(token),))


class Throttle:
    """Blocks a (ip, username) pair after 5 failed logins within 60 seconds."""
    def __init__(self, limit=5, window=60):
        self.limit, self.window, self.fails = limit, window, {}

    def blocked(self, key):
        now = time.time()
        self.fails[key] = [t for t in self.fails.get(key, []) if now - t < self.window]
        return len(self.fails[key]) >= self.limit

    def fail(self, key):
        self.fails.setdefault(key, []).append(time.time())

    def clear(self, key):
        self.fails.pop(key, None)
