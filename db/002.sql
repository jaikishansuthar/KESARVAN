alter table coupons add column if not exists max_uses int not null default 100 check(max_uses>0);
create table if not exists redemptions(order_id uuid primary key references orders,code text not null references coupons);
create index if not exists coupon_usage on redemptions(code);
create table if not exists operations(order_id uuid references orders,action text,completed boolean not null default false,created timestamptz default now(),primary key(order_id,action));
alter table order_items alter column qty set not null;
alter table variants alter column stock set not null, alter column price set not null, alter column grams set not null;
create table if not exists checkout_requests(id uuid primary key,fingerprint text not null,response jsonb);
