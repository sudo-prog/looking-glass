-- Create tables for canvases and items
create table canvases (
    id uuid primary key,
    user_id uuid not null references auth.users,
    title text,
    viewport jsonb,
    version bigint,
    updated_at timestamptz
);

create table items (
    id text primary key,
    canvas_id uuid references canvases on delete cascade,
    user_id uuid not null references auth.users,
    type text,
    x double precision,
    y double precision,
    payload jsonb,
    updated_at timestamptz,
    deleted_at timestamptz
);

-- Enable Row Level Security
alter table canvases enable row level security;
alter table items enable row level security;

-- Policies: users can only see and modify their own data
create policy "Users can view their own canvases" on canvases
    for select using (auth.uid() = user_id);

create policy "Users can insert their own canvases" on canvases
    for insert with check (auth.uid() = user_id);

create policy "Users can update their own canvases" on canvases
    for update using (auth.uid() = user_id);

create policy "Users can delete their own canvases" on canvases
    for delete using (auth.uid() = user_id);

create policy "Users can view their own items" on items
    for select using (auth.uid() = user_id);

create policy "Users can insert their own items" on items
    for insert with check (auth.uid() = user_id);

create policy "Users can update their own items" on items
    for update using (auth.uid() = user_id);

create policy "Users can delete their own items" on items
    for delete using (auth.uid() = user_id);

-- Trigger to update updated_at timestamp
create or replace function update_updated_at_column()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language 'plpgsql';

create trigger update_canvases_updated_at before update on canvases
    for each row execute procedure update_updated_at_column();

create trigger update_items_updated_at before update on items
    for each row execute procedure update_updated_at_column();