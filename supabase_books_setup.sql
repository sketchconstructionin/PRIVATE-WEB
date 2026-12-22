-- One-time setup for Sketch Construction Books cloud sync in Supabase
-- Paste and run this entire script in your Supabase Dashboard -> SQL Editor.

CREATE TABLE IF NOT EXISTS public.sketch_books_state (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable Row Level Security (only the signed-in owner can read/write their own books)
ALTER TABLE public.sketch_books_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own books" ON public.sketch_books_state;
CREATE POLICY "Users can read own books"
  ON public.sketch_books_state
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own books" ON public.sketch_books_state;
CREATE POLICY "Users can insert own books"
  ON public.sketch_books_state
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own books" ON public.sketch_books_state;
CREATE POLICY "Users can update own books"
  ON public.sketch_books_state
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own books" ON public.sketch_books_state;
CREATE POLICY "Users can delete own books"
  ON public.sketch_books_state
  FOR DELETE
  USING (auth.uid() = user_id);
