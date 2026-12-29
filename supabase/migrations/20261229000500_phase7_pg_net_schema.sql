-- Keep pg_net out of the public API schema. Its functions live in "net"
-- either way; this only moves the extension's registration.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
