# Supabase Integration for Looking Glass

## Setup Instructions

1. Create a Supabase project at https://supabase.com/dashboard
2. Obtain your project URL and anon key from Settings > API
3. Add the following environment variables to your `.env` file:
   ```
   VITE_SUPABASE_URL=your-project-url
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Apply the database migration:
   ```bash
   # Using Supabase CLI
   supabase db push --db-url postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-ID].supabase.co:5432/postgres
   
   # Or manually execute the SQL in the Supabase SQL editor
   ```

## Database Schema

The schema consists of two tables:
- `canvases`: Stores canvas metadata
- `items`: Stores individual items (cards, notes, etc.) belonging to a canvas

Row Level Security (RLS) is enabled to ensure users can only access their own data.

## Migration Details

See `migrations/0001_init.sql` for the full schema definition including:
- Tables with appropriate columns and data types
- Foreign key relationships
- RLS policies
- Triggers for automatic timestamp updates

## Security

RLS policies ensure that:
- Users can only select/insert/update/delete their own canvases
- Users can only select/insert/update/delete their own items
- Data isolation is enforced at the database level