import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PlayIcon, Square, RefreshCwIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Project {
  id: string;
  title: string;
  description: string;
  display_order: number;
}

interface Vote {
  project_id: string;
}

interface VotingSession {
  id: string;
  is_active: boolean;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number;
}

const DemoPage = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [session, setSession] = useState<VotingSession | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
    setupRealtimeSubscription();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isSimulating && session?.is_active) {
      interval = setInterval(() => {
        simulateRandomVote();
      }, Math.random() * 2000 + 1000); // Random interval between 1-3 seconds
    }
    return () => clearInterval(interval);
  }, [isSimulating, session?.is_active, projects]);

  const fetchData = async () => {
    const [projectsRes, votesRes, sessionRes] = await Promise.all([
      supabase.from("projects").select("*").order("display_order"),
      supabase.from("votes").select("project_id"),
      supabase.from("voting_sessions").select("*").order("created_at", { ascending: false }).limit(1).single()
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (votesRes.data) setVotes(votesRes.data);
    if (sessionRes.data) setSession(sessionRes.data);
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('demo-voting-updates')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'votes' },
        (payload) => {
          setVotes(prev => [...prev, payload.new as Vote]);
        }
      )
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'voting_sessions' },
        (payload) => {
          setSession(payload.new as VotingSession);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const simulateRandomVote = async () => {
    if (!session?.id || !session.is_active || projects.length === 0) return;

    // Pick a random project with weighted probability
    // Give slightly higher chance to first two projects for more realistic demo
    const weights = [0.4, 0.35, 0.25];
    const randomValue = Math.random();
    let cumulativeWeight = 0;
    let selectedProjectIndex = 0;

    for (let i = 0; i < weights.length; i++) {
      cumulativeWeight += weights[i];
      if (randomValue <= cumulativeWeight) {
        selectedProjectIndex = i;
        break;
      }
    }

    const selectedProject = projects[selectedProjectIndex];
    if (!selectedProject) return;

    // Generate a random IP for the demo vote
    const randomIP = `192.168.1.${Math.floor(Math.random() * 254) + 1}`;

    try {
      await supabase
        .from("votes")
        .insert({
          project_id: selectedProject.id,
          session_id: session.id,
          voter_ip: randomIP
        });
    } catch (error) {
      // Ignore errors in demo mode (likely duplicate IP)
    }
  };

  const startSimulation = () => {
    setIsSimulating(true);
    toast({ 
      title: "Demo Mode Started", 
      description: "Automatic votes will be generated every 1-3 seconds" 
    });
  };

  const stopSimulation = () => {
    setIsSimulating(false);
    toast({ 
      title: "Demo Mode Stopped", 
      description: "Automatic vote generation has been paused" 
    });
  };

  const clearAllVotes = async () => {
    if (!session?.id) return;

    const { error } = await supabase
      .from("votes")
      .delete()
      .eq("session_id", session.id);

    if (!error) {
      setVotes([]);
      toast({ 
        title: "Votes Cleared", 
        description: "All demo votes have been removed" 
      });
    }
  };

  const getVoteCount = (projectId: string) => {
    return votes.filter(vote => vote.project_id === projectId).length;
  };

  const getTotalVotes = () => votes.length;

  const getVotePercentage = (projectId: string) => {
    const total = getTotalVotes();
    if (total === 0) return 0;
    return Math.round((getVoteCount(projectId) / total) * 100);
  };

  return (
    <div className="min-h-screen bg-gradient-hero p-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-white mb-4">Demo Mode</h1>
          <p className="text-xl text-white/80">Test the voting system with simulated votes</p>
        </div>

        {/* Demo Controls */}
        <Card className="mb-8 shadow-card">
          <CardHeader>
            <CardTitle className="text-2xl">Demo Controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4">
              {!isSimulating ? (
                <Button 
                  onClick={startSimulation}
                  disabled={!session?.is_active}
                  size="lg"
                  className="animate-pulse-glow"
                >
                  <PlayIcon className="mr-2 h-5 w-5" />
                  Start Auto-Voting
                </Button>
              ) : (
                <Button 
                  onClick={stopSimulation}
                  variant="destructive"
                  size="lg"
                >
                  <Square className="mr-2 h-5 w-5" />
                  Stop Auto-Voting
                </Button>
              )}

              <Button 
                onClick={clearAllVotes}
                variant="outline"
                size="lg"
              >
                <RefreshCwIcon className="mr-2 h-5 w-5" />
                Clear All Votes
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div className="text-center p-4 bg-primary/10 rounded-lg">
                <div className="text-2xl font-bold text-primary">{getTotalVotes()}</div>
                <p className="text-sm text-muted-foreground">Total Votes</p>
              </div>
              <div className="text-center p-4 bg-secondary/10 rounded-lg">
                <div className="text-2xl font-bold">
                  {isSimulating ? "ON" : "OFF"}
                </div>
                <p className="text-sm text-muted-foreground">Auto-Voting</p>
              </div>
              <div className="text-center p-4 bg-accent/10 rounded-lg">
                <div className="text-2xl font-bold">
                  {session?.is_active ? "ACTIVE" : "INACTIVE"}
                </div>
                <p className="text-sm text-muted-foreground">Voting Session</p>
              </div>
            </div>

            {!session?.is_active && (
              <div className="p-4 bg-warning/10 border border-warning/20 rounded-lg">
                <p className="text-warning-foreground">
                  ⚠️ Note: Voting session is not active. Start voting from the admin panel to enable auto-voting simulation.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Live Results */}
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              Live Demo Results
              <Badge variant="secondary">{getTotalVotes()} votes</Badge>
              {isSimulating && <Badge className="animate-pulse">Auto-voting</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {projects.map((project) => {
                const voteCount = getVoteCount(project.id);
                const percentage = getVotePercentage(project.id);
                
                return (
                  <div key={project.id} className="space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="font-semibold text-lg">{project.title}</h4>
                      <div className="flex items-center gap-3">
                        <span className="text-2xl font-bold text-primary">{voteCount}</span>
                        <Badge variant="outline" className="text-lg px-3 py-1">
                          {percentage}%
                        </Badge>
                      </div>
                    </div>
                    <Progress 
                      value={percentage} 
                      className="h-4 animate-progress-fill" 
                    />
                    <p className="text-muted-foreground">{project.description}</p>
                  </div>
                );
              })}
            </div>

            {getTotalVotes() === 0 && (
              <div className="text-center py-8">
                <p className="text-lg text-muted-foreground">
                  No votes yet. Start the simulation to see live results!
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-8 text-center">
          <p className="text-sm text-white/60">
            Demo mode simulates real voting behavior for testing purposes.
            Visit <a href="/admin" className="underline hover:text-white">Admin Panel</a> to control actual voting sessions.
          </p>
        </div>
      </div>
    </div>
  );
};

export default DemoPage;