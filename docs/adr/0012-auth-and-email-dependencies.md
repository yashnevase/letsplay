# ADR 0012 — Account and mail dependencies

Use `jsonwebtoken` for pinned-algorithm access JWTs, `cookie-parser` and `cors` for Express transport controls, and `nodemailer` for SMTP from the durable outbox.

Authentication throttles and login backoff are bounded per process. Session rotation, family revocation, email token consumption, organizer decisions, and outbox leases are enforced in the database. Email links contain signed bearer tokens derived from the stored nonce and placed in the URL fragment.
