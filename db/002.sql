alter table coupons add column if not exists max_uses int not null default 100 check(max_uses>0);
create table if not exists redemptions(order_id uuid primary key references orders,code text not null references coupons);
create index if not exists coupon_usage on redemptions(code);
create table if not exists operations(order_id uuid references orders,action text,completed boolean not null default false,created timestamptz default now(),primary key(order_id,action));
alter table order_items alter column qty set not null;
alter table variants alter column stock set not null, alter column price set not null, alter column grams set not null;
create table if not exists checkout_requests(id uuid primary key,fingerprint text not null,response jsonb);

alter table orders add column if not exists checked_at timestamptz;
alter table checkout_requests add column if not exists recovery uuid;
create table if not exists request_limits (bucket text primary key, hits int not null, expires timestamptz not null);
create index if not exists request_expiry on request_limits(expires);
create table if not exists invoice_series(series text primary key, serial int not null check(serial between 1 and 999999999));
