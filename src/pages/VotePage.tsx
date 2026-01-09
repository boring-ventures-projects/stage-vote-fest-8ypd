import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckIcon, VoteIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Project {
  id: string;
  title: string;
  description: string;
  display_order: number;
}

interface VotingSession {
  id: string;
  is_active: boolean;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number;
}

const VotePage = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [session, setSession] = useState<VotingSession | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedProject, setVotedProject] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
    checkIfAlreadyVoted();
    setupRealtimeSubscription();
  }, []);

  const fetchData = async () => {
    const [projectsRes, sessionRes] = await Promise.all([
      supabase.from("projects").select("*").order("display_order"),
      supabase.from("voting_sessions").select("*").order("created_at", { ascending: false }).limit(1).single()
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (sessionRes.data) setSession(sessionRes.data);
  };

  const checkIfAlreadyVoted = async () => {
    // Get client IP (in a real app, this would be handled server-side)
    // For demo, we'll use a simple browser fingerprint
    const fingerprint = getClientFingerprint();
    
    if (!session?.id) return;

    const { data } = await supabase
      .from("votes")
      .select("project_id")
      .eq("session_id", session.id)
      .eq("voter_ip", fingerprint)
      .single();

    if (data) {
      setHasVoted(true);
      setVotedProject(data.project_id);
    }
  };

  const getClientFingerprint = () => {
    // Simple client fingerprint for demo purposes
    // In production, you'd want a more sophisticated approach
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx?.fillText('fingerprint', 10, 10);
    const fingerprint = canvas.toDataURL();
    return fingerprint.slice(-50); // Take last 50 chars as IP simulation
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('voting-session-updates')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'voting_sessions' },
        (payload) => {
          setSession(payload.new as VotingSession);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const handleVote = async (projectId: string) => {
    if (!session?.id || !session.is_active || hasVoted) return;

    setIsVoting(true);

    try {
      const { error } = await supabase
        .from("votes")
        .insert({
          project_id: projectId,
          session_id: session.id,
          voter_ip: getClientFingerprint()
        });

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          toast({ 
            title: "Already Voted", 
            description: "You've already voted. Thank you for participating!",
            variant: "destructive"
          });
          setHasVoted(true);
        } else {
          toast({ 
            title: "Error", 
            description: "Failed to submit vote. Please try again.",
            variant: "destructive"
          });
        }
      } else {
        setHasVoted(true);
        setVotedProject(projectId);
        toast({ 
          title: "Vote Submitted!", 
          description: "Thank you for your vote!",
          duration: 5000
        });
      }
    } catch (error) {
      toast({ 
        title: "Error", 
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsVoting(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-voting flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-lg text-muted-foreground">Loading voting session...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!session.is_active) {
    return (
      <div className="min-h-screen bg-gradient-voting flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <VoteIcon className="mx-auto h-16 w-16 text-muted-foreground" />
              <h2 className="text-2xl font-bold">Voting Not Active</h2>
              <p className="text-muted-foreground">
                Voting hasn't started yet. Please wait for the presenter to begin the voting session.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (hasVoted) {
    const votedProjectData = projects.find(p => p.id === votedProject);
    
    return (
      <div className="min-h-screen bg-gradient-voting flex items-center justify-center p-4">
        <Card className="w-full max-w-md animate-bounce-in">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-success rounded-full flex items-center justify-center">
                <CheckIcon className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-success">Thank You!</h2>
              <p className="text-muted-foreground">
                Your vote has been submitted successfully.
              </p>
              {votedProjectData && (
                <div className="mt-4 p-4 bg-primary/10 rounded-lg">
                  <p className="text-sm text-muted-foreground">You voted for:</p>
                  <p className="font-semibold text-primary">{votedProjectData.title}</p>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                You can now close this page.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-voting p-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">Tech Conference Voting</h1>
          <p className="text-xl text-muted-foreground mb-4">
            Vote for the project you'd like to see built live on stage!
          </p>
          <Badge variant="secondary" className="text-sm">
            One vote per device
          </Badge>
        </div>

        <div className="space-y-6">
          {projects.map((project, index) => (
            <Card 
              key={project.id} 
              className="shadow-card hover:shadow-glow transition-all duration-300 animate-fade-in-up"
              style={{ animationDelay: `${index * 150}ms` }}
            >
              <CardHeader>
                <CardTitle className="text-xl">{project.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">{project.description}</p>
                <Button
                  onClick={() => handleVote(project.id)}
                  disabled={isVoting}
                  size="lg"
                  className="w-full h-12 text-lg animate-vote-pop hover:animate-vote-pop"
                >
                  <VoteIcon className="mr-2 h-5 w-5" />
                  {isVoting ? "Submitting..." : "Vote for This Project"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">
            Voting is secure and anonymous. Results will be shown on the main screen.
          </p>
        </div>
      </div>
    </div>
  );
};

export default VotePage;