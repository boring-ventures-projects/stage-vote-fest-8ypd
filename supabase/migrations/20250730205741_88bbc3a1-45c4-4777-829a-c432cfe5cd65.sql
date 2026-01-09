-- Fix the realtime setup with proper syntax

-- Enable realtime for live updates
ALTER TABLE public.votes REPLICA IDENTITY FULL;
ALTER TABLE public.voting_sessions REPLICA IDENTITY FULL;

-- Add tables to realtime publication using correct syntax
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.voting_sessions;