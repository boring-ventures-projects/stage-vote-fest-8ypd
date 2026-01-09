-- Create voting system tables

-- Projects table for the three voting options
CREATE TABLE public.projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Voting sessions table to manage voting state
CREATE TABLE public.voting_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  is_active BOOLEAN NOT NULL DEFAULT false,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  duration_minutes INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Votes table to store individual votes with IP restriction
CREATE TABLE public.votes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.voting_sessions(id) ON DELETE CASCADE,
  voter_ip INET NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voting_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for projects (public read access)
CREATE POLICY "Projects are viewable by everyone" 
ON public.projects 
FOR SELECT 
USING (true);

-- RLS Policies for voting sessions (public read access)
CREATE POLICY "Voting sessions are viewable by everyone" 
ON public.voting_sessions 
FOR SELECT 
USING (true);

-- RLS Policies for votes (public read for counting, restricted insert)
CREATE POLICY "Votes are viewable by everyone for counting" 
ON public.votes 
FOR SELECT 
USING (true);

CREATE POLICY "Anyone can insert votes during active session" 
ON public.votes 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.voting_sessions 
    WHERE id = session_id 
    AND is_active = true
  )
);

-- Create indexes for performance
CREATE INDEX idx_votes_project_id ON public.votes(project_id);
CREATE INDEX idx_votes_session_id ON public.votes(session_id);
CREATE INDEX idx_votes_voter_ip ON public.votes(voter_ip);
CREATE UNIQUE INDEX idx_unique_vote_per_ip_session ON public.votes(voter_ip, session_id);

-- Insert the three project options
INSERT INTO public.projects (title, description, display_order) VALUES
('Personal Finance Tracker', 'A sleek app to manage your income, expenses, and budgets with beautiful charts and insights.', 1),
('Notion-Style Digital Workspace', 'An all-in-one workspace for notes, tasks, databases, and team collaboration.', 2),
('Simple E-commerce Store Creator', 'A drag-and-drop platform to quickly launch and manage your online store.', 3);

-- Create a default voting session
INSERT INTO public.voting_sessions (is_active, duration_minutes) VALUES (false, 5);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for voting sessions updated_at
CREATE TRIGGER update_voting_sessions_updated_at
BEFORE UPDATE ON public.voting_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for live updates
ALTER TABLE public.votes REPLICA IDENTITY FULL;
ALTER TABLE public.voting_sessions REPLICA IDENTITY FULL;

-- Add tables to realtime publication
INSERT INTO realtime.publications_with_changes (publication_name, table_name) 
VALUES 
  ('supabase_realtime', 'votes'),
  ('supabase_realtime', 'voting_sessions');